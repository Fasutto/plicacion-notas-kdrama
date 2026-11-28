//! Export/import en el mismo formato que la versión Electron:
//! `backup.json` + carpeta `backup_images/` con los archivos.
//! El import también acepta backups de la versión móvil (imágenes como data URLs,
//! ids como texto).

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};

use base64::{engine::general_purpose::STANDARD, Engine as _};
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::db::Library;
use crate::error::{invalid, Result};
use crate::images::{self, is_local_name};
use crate::models::{clean_notes, lenient_opt_f64, lenient_opt_id, title_key};

pub const BACKUP_VERSION: &str = "1.0";

#[derive(Debug, Serialize, Deserialize)]
pub struct BackupFile {
    #[serde(default = "default_version")]
    pub version: String,
    #[serde(rename = "exportDate", default)]
    pub export_date: Option<String>,
    pub categories: Vec<BackupCategory>,
    pub reviews: Vec<BackupReview>,
}

fn default_version() -> String {
    BACKUP_VERSION.to_owned()
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BackupCategory {
    #[serde(default, deserialize_with = "lenient_opt_id")]
    pub id: Option<i64>,
    pub name: String,
    #[serde(default)]
    pub created_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct BackupReview {
    #[serde(default, deserialize_with = "lenient_opt_id")]
    pub id: Option<i64>,
    pub title: String,
    #[serde(default, deserialize_with = "lenient_opt_id")]
    pub category_id: Option<i64>,
    #[serde(default, deserialize_with = "lenient_opt_f64")]
    pub score: Option<f64>,
    #[serde(default)]
    pub image_path: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
    #[serde(default)]
    pub created_at: Option<String>,
}

#[derive(Debug, Default, Clone, PartialEq, Eq, Serialize)]
pub struct ImportSummary {
    /// Categorías nuevas creadas.
    pub categories: usize,
    /// Reseñas nuevas creadas.
    pub reviews: usize,
    /// Reseñas omitidas por título duplicado o inválido.
    pub skipped: usize,
}

/// `.../backup.json` → `.../backup_images`
pub fn images_dir_for(json_path: &Path) -> PathBuf {
    let stem = json_path.file_stem().and_then(|s| s.to_str()).unwrap_or("backup");
    json_path.with_file_name(format!("{stem}_images"))
}

fn now_iso() -> String {
    // Sin dependencias de fechas: SQLite ya sabe formatear.
    rusqlite::Connection::open_in_memory()
        .and_then(|c| c.query_row("SELECT strftime('%Y-%m-%dT%H:%M:%fZ','now')", [], |r| r.get(0)))
        .unwrap_or_default()
}

fn today_ymd() -> String {
    rusqlite::Connection::open_in_memory()
        .and_then(|c| c.query_row("SELECT strftime('%Y-%m-%d','now','localtime')", [], |r| r.get(0)))
        .unwrap_or_else(|_| "latest".to_owned())
}

const MAX_AUTO_HISTORY_FILES: usize = 7;

impl Library {
    fn read_backup_records(&self) -> Result<(Vec<BackupCategory>, Vec<BackupReview>)> {
        let categories = {
            let mut stmt = self.conn.prepare("SELECT id, name, created_at FROM categories ORDER BY id")?;
            let rows = stmt.query_map([], |r| {
                Ok(BackupCategory { id: r.get(0)?, name: r.get(1)?, created_at: r.get(2)? })
            })?;
            rows.collect::<rusqlite::Result<Vec<_>>>()?
        };
        let reviews = {
            let mut stmt = self.conn.prepare(
                "SELECT id, title, category_id, score, image_path, notes, created_at FROM reviews ORDER BY id",
            )?;
            let rows = stmt.query_map([], |r| {
                Ok(BackupReview {
                    id: r.get(0)?,
                    title: r.get(1)?,
                    category_id: r.get(2)?,
                    score: r.get(3)?,
                    image_path: r.get(4)?,
                    notes: r.get(5)?,
                    created_at: r.get(6)?,
                })
            })?;
            rows.collect::<rusqlite::Result<Vec<_>>>()?
        };
        Ok((categories, reviews))
    }

    pub fn export_to(&self, json_path: &Path) -> Result<PathBuf> {
        let (categories, reviews) = self.read_backup_records()?;

        if let Some(parent) = json_path.parent() {
            fs::create_dir_all(parent)?;
        }

        let images_dir = images_dir_for(json_path);
        fs::create_dir_all(&images_dir)?;
        for name in reviews.iter().filter_map(|r| r.image_path.as_deref()).filter(|p| is_local_name(p)) {
            let src = self.images.path_of(name)?;
            let dst = images_dir.join(name);
            if src.is_file() && !dst.is_file() {
                fs::copy(&src, &dst)?;
            }
        }

        let file = BackupFile {
            version: BACKUP_VERSION.to_owned(),
            export_date: Some(now_iso()),
            categories,
            reviews,
        };
        let payload = serde_json::to_vec_pretty(&file)?;
        let tmp = json_path.with_extension("json.tmp");
        fs::write(&tmp, &payload)?;
        fs::rename(&tmp, json_path)?;
        Ok(json_path.to_path_buf())
    }

    /// Exporta toda la biblioteca como un único JSON v1.0 autocontenido con las imágenes
    /// locales incrustadas como Data URLs (ideal para respaldo público en Android).
    pub fn export_embedded_json(&self) -> Result<String> {
        let (categories, mut reviews) = self.read_backup_records()?;
        for rev in &mut reviews {
            if let Some(name) = rev.image_path.as_deref() {
                if is_local_name(name) {
                    if let Ok((bytes, mime)) = self.images.read(name) {
                        rev.image_path = Some(format!("data:{mime};base64,{}", STANDARD.encode(bytes)));
                    }
                }
            }
        }
        let file = BackupFile {
            version: BACKUP_VERSION.to_owned(),
            export_date: Some(now_iso()),
            categories,
            reviews,
        };
        Ok(serde_json::to_string_pretty(&file)?)
    }

    /// Genera respaldo automático en `dir/valoraciones-auto-backup.json` (+ imágenes)
    /// y conserva hasta 7 copias diarias en `dir/history/`.
    pub fn write_auto_backup(&self, dir: &Path) -> Result<PathBuf> {
        fs::create_dir_all(dir)?;
        let main_path = dir.join("valoraciones-auto-backup.json");
        self.export_to(&main_path)?;

        let history_dir = dir.join("history");
        if fs::create_dir_all(&history_dir).is_ok() {
            let dated = history_dir.join(format!("valoraciones-{}.json", today_ymd()));
            let _ = fs::copy(&main_path, &dated);
            if let Ok(entries) = fs::read_dir(&history_dir) {
                let mut files: Vec<PathBuf> = entries
                    .filter_map(|e| e.ok().map(|e| e.path()))
                    .filter(|p| p.extension().is_some_and(|ext| ext == "json"))
                    .collect();
                files.sort();
                while files.len() > MAX_AUTO_HISTORY_FILES {
                    let oldest = files.remove(0);
                    let _ = fs::remove_file(oldest);
                }
            }
        }

        Ok(main_path)
    }

    pub fn import_from(&mut self, json_path: &Path) -> Result<ImportSummary> {
        let data: BackupFile = serde_json::from_slice(&fs::read(json_path)?)
            .map_err(|e| invalid(format!("Formato de archivo inválido: {e}")))?;
        let images_src = images_dir_for(json_path);
        let mut summary = ImportSummary::default();

        let tx = self.conn.transaction()?;

        // Categorías: si ya existe una con el mismo nombre se reutiliza.
        let mut by_name: HashMap<String, i64> = {
            let mut stmt = tx.prepare("SELECT id, name FROM categories")?;
            let rows = stmt.query_map([], |r| Ok((title_key(&r.get::<_, String>(1)?), r.get(0)?)))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let mut id_map: HashMap<i64, i64> = HashMap::new();
        for c in &data.categories {
            let name = c.name.trim();
            if name.is_empty() {
                continue;
            }
            let key = title_key(name);
            let new_id = match by_name.get(&key) {
                Some(&existing) => existing,
                None => {
                    let id_free = match c.id {
                        Some(id) => tx
                            .query_row("SELECT 1 FROM categories WHERE id = ?1", [id], |_| Ok(()))
                            .optional()?
                            .is_none(),
                        None => false,
                    };
                    let keep_id = if id_free { c.id } else { None };
                    tx.execute(
                        "INSERT INTO categories (id, name, created_at) VALUES (?1, ?2, COALESCE(?3, CURRENT_TIMESTAMP))",
                        params![keep_id, name, c.created_at],
                    )?;
                    summary.categories += 1;
                    let id = tx.last_insert_rowid();
                    by_name.insert(key, id);
                    id
                }
            };
            if let Some(old) = c.id {
                id_map.insert(old, new_id);
            }
        }

        // Reseñas: se omiten las que ya existen (mismo título).
        let mut titles: HashSet<String> = {
            let mut stmt = tx.prepare("SELECT title FROM reviews")?;
            let rows = stmt.query_map([], |r| Ok(title_key(&r.get::<_, String>(0)?)))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        for r in &data.reviews {
            let title = r.title.trim();
            let key = title_key(title);
            if title.is_empty() || titles.contains(&key) {
                summary.skipped += 1;
                continue;
            }
            let category_id = r.category_id.and_then(|old| id_map.get(&old).copied());
            let score = r.score.filter(|s| s.is_finite() && (0.0..=10.0).contains(s));
            let image_path = match r.image_path.as_deref().map(str::trim) {
                None | Some("") => None,
                Some(p) if p.starts_with("data:") => self.images.save_base64(p).ok(),
                Some(p) if p.starts_with("http") => Some(p.to_owned()),
                Some(p) if images::validate_name(p).is_ok() => {
                    let src = images_src.join(p);
                    if src.is_file() {
                        self.images.import_file(&src, p)?;
                    }
                    self.images.exists(p).then(|| p.to_owned())
                }
                Some(_) => None,
            };
            let id_free = match r.id {
                Some(id) => tx
                    .query_row("SELECT 1 FROM reviews WHERE id = ?1", [id], |_| Ok(()))
                    .optional()?
                    .is_none(),
                None => false,
            };
            tx.execute(
                "INSERT INTO reviews (id, title, category_id, score, image_path, notes, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6, COALESCE(?7, CURRENT_TIMESTAMP))",
                params![
                    if id_free { r.id } else { None },
                    title,
                    category_id,
                    score,
                    image_path,
                    clean_notes(r.notes.clone()),
                    r.created_at
                ],
            )?;
            titles.insert(key);
            summary.reviews += 1;
        }

        tx.commit()?;
        Ok(summary)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::tests::{lib, PNG};
    use crate::models::NewReview;

    #[test]
    fn export_then_import_into_clean_install() {
        let (_d1, src) = lib();
        let cat = src.add_category("Thriller").unwrap();
        let img = src.images().save(PNG).unwrap();
        src.add_review(NewReview {
            title: "Signal".into(),
            category_id: Some(cat.id),
            score: Some(9.0),
            image_path: Some(img.clone()),
            notes: Some("Top".into()),
        })
        .unwrap();
        src.add_review(NewReview { title: "Sin imagen".into(), ..Default::default() }).unwrap();

        let out = tempfile::tempdir().unwrap();
        let json = out.path().join("notees-backup.json");
        src.export_to(&json).unwrap();
        assert!(out.path().join("notees-backup_images").join(&img).is_file());

        let (_d2, mut dst) = lib();
        let s = dst.import_from(&json).unwrap();
        assert_eq!(s.reviews, 2);
        assert_eq!(s.categories, 1, "las categorías por defecto se reutilizan; solo Thriller es nueva");
        let signal = dst.reviews().unwrap().into_iter().find(|r| r.title == "Signal").unwrap();
        assert_eq!(signal.category.as_deref(), Some("Thriller"));
        assert_eq!(signal.notes.as_deref(), Some("Top"));
        assert!(dst.images().exists(signal.image_path.as_deref().unwrap()));

        // Importar dos veces no duplica.
        let again = dst.import_from(&json).unwrap();
        assert_eq!((again.reviews, again.categories, again.skipped), (0, 0, 2));
    }

    #[test]
    fn imports_mobile_backup_with_data_urls_and_string_ids() {
        let out = tempfile::tempdir().unwrap();
        let json = out.path().join("movil.json");
        let data_url = format!("data:image/png;base64,{}", STANDARD.encode(PNG));
        let body = serde_json::json!({
            "version": "1.0",
            "categories": [{ "id": 1, "name": "k-drama", "created_at": "2025-01-01T00:00:00.000Z" }],
            "reviews": [{
                "id": 5, "title": "Goblin", "category_id": "1", "score": 10,
                "image_path": data_url, "notes": "", "created_at": "2025-02-01T10:00:00.000Z"
            }]
        });
        fs::write(&json, serde_json::to_vec(&body).unwrap()).unwrap();

        let (_d, mut dst) = lib();
        let s = dst.import_from(&json).unwrap();
        assert_eq!((s.categories, s.reviews), (0, 1), "k-drama coincide con K-Drama");
        let r = &dst.reviews().unwrap()[0];
        assert_eq!(r.category.as_deref(), Some("K-Drama"));
        assert_eq!(r.notes, None);
        assert_eq!(r.created_at.as_deref(), Some("2025-02-01T10:00:00.000Z"));
        assert!(dst.images().exists(r.image_path.as_deref().unwrap()));
    }

    #[test]
    fn rejects_garbage_files() {
        let out = tempfile::tempdir().unwrap();
        let json = out.path().join("x.json");
        fs::write(&json, b"{\"foo\":1}").unwrap();
        let (_d, mut dst) = lib();
        assert!(dst.import_from(&json).is_err());
    }

    #[test]
    fn embedded_backup_and_auto_backup_roundtrip() {
        let (_d1, src) = lib();
        let img = src.images().save(PNG).unwrap();
        src.add_review(NewReview {
            title: "My Mister".into(),
            category_id: Some(1),
            score: Some(10.0),
            image_path: Some(img),
            notes: Some("Obra maestra".into()),
        })
        .unwrap();

        let embedded = src.export_embedded_json().unwrap();
        assert!(embedded.contains("data:image/png;base64,"));

        let out = tempfile::tempdir().unwrap();
        let embedded_path = out.path().join("embedded.json");
        fs::write(&embedded_path, embedded).unwrap();

        let (_d2, mut dst) = lib();
        let summary = dst.import_from(&embedded_path).unwrap();
        assert_eq!(summary.reviews, 1);
        let imported = &dst.reviews().unwrap()[0];
        assert_eq!(imported.title, "My Mister");
        assert!(dst.images().exists(imported.image_path.as_deref().unwrap()));

        let auto_dir = out.path().join("auto");
        let auto_path = src.write_auto_backup(&auto_dir).unwrap();
        assert!(auto_path.is_file());
        assert!(auto_dir.join("history").is_dir());
    }
}
