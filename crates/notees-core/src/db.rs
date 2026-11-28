use std::path::Path;
use std::time::Duration;

use rusqlite::{params, Connection, OptionalExtension, Row};

use crate::error::{Error, Result};
use crate::images::{self, ImageStore};
use crate::models::{
    clean_notes, title_key, validate_category_name, validate_score, validate_title, Category,
    NewReview, Review, ReviewPatch, TitleMatch,
};

pub const DEFAULT_CATEGORIES: [&str; 5] = ["K-Drama", "J-Drama", "C-Drama", "Anime", "Película"];

/// Versión del esquema guardada en `PRAGMA user_version`.
pub const SCHEMA_VERSION: i64 = 2;

/// v1: idéntico al esquema de la versión Electron (así su `data.db` abre tal cual).
const SCHEMA_V1: &str = "
CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category_id INTEGER,
    score REAL,
    image_path TEXT,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(category_id) REFERENCES categories(id)
);";

/// v2: índices y limpieza de referencias rotas (sql.js no aplicaba claves foráneas).
const SCHEMA_V2: &str = "
UPDATE reviews SET category_id = NULL
    WHERE category_id IS NOT NULL AND category_id NOT IN (SELECT id FROM categories);
CREATE INDEX IF NOT EXISTS idx_reviews_created_at ON reviews(created_at);
CREATE INDEX IF NOT EXISTS idx_reviews_category_id ON reviews(category_id);";

const REVIEW_SELECT: &str = "
SELECT r.id, r.title, r.category_id, c.name, r.score, r.image_path, r.notes, r.created_at
FROM reviews r LEFT JOIN categories c ON c.id = r.category_id";

/// Acceso a los datos de la app: SQLite + almacén de imágenes.
pub struct Library {
    pub(crate) conn: Connection,
    pub(crate) images: ImageStore,
}

impl Library {
    pub fn open(db_path: &Path, images: ImageStore) -> Result<Self> {
        if let Some(parent) = db_path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        Self::init(Connection::open(db_path)?, images)
    }

    pub fn open_in_memory(images: ImageStore) -> Result<Self> {
        Self::init(Connection::open_in_memory()?, images)
    }

    fn init(conn: Connection, images: ImageStore) -> Result<Self> {
        conn.busy_timeout(Duration::from_secs(5))?;
        conn.pragma_update(None, "foreign_keys", "ON")?;
        let _mode: String = conn.query_row("PRAGMA journal_mode = WAL", [], |r| r.get(0))?;
        let mut lib = Self { conn, images };
        lib.migrate()?;
        lib.externalize_inline_images()?;
        Ok(lib)
    }

    pub fn images(&self) -> &ImageStore {
        &self.images
    }

    pub fn schema_version(&self) -> Result<i64> {
        Ok(self.conn.pragma_query_value(None, "user_version", |r| r.get(0))?)
    }

    fn migrate(&mut self) -> Result<()> {
        let version = self.schema_version()?;
        if version >= SCHEMA_VERSION {
            return Ok(());
        }
        let tx = self.conn.transaction()?;
        if version < 1 {
            tx.execute_batch(SCHEMA_V1)?;
            let empty: bool = tx.query_row(
                "SELECT (SELECT COUNT(*) FROM categories) = 0 AND (SELECT COUNT(*) FROM reviews) = 0",
                [],
                |r| r.get(0),
            )?;
            if empty {
                for name in DEFAULT_CATEGORIES {
                    tx.execute("INSERT INTO categories (name) VALUES (?1)", [name])?;
                }
            }
        }
        if version < 2 {
            tx.execute_batch(SCHEMA_V2)?;
        }
        tx.pragma_update(None, "user_version", SCHEMA_VERSION)?;
        tx.commit()?;
        Ok(())
    }

    /// Las versiones anteriores guardaban fotos subidas como data URLs dentro
    /// de la BD. Las pasamos a archivos para que la BD quede ligera.
    fn externalize_inline_images(&mut self) -> Result<usize> {
        let rows: Vec<(i64, String)> = {
            let mut stmt = self
                .conn
                .prepare("SELECT id, image_path FROM reviews WHERE image_path LIKE 'data:%'")?;
            let rows = stmt.query_map([], |r| Ok((r.get(0)?, r.get(1)?)))?;
            rows.collect::<rusqlite::Result<_>>()?
        };
        let mut converted = 0;
        for (id, data_url) in rows {
            // Si una imagen vieja está corrupta la dejamos como está: no bloquea el arranque.
            if let Ok(name) = self.images.save_base64(&data_url) {
                self.conn
                    .execute("UPDATE reviews SET image_path = ?1 WHERE id = ?2", params![name, id])?;
                converted += 1;
            }
        }
        Ok(converted)
    }

    // ---------------- Categorías ----------------

    pub fn categories(&self) -> Result<Vec<Category>> {
        let mut stmt = self
            .conn
            .prepare("SELECT id, name, created_at FROM categories ORDER BY name COLLATE NOCASE, id")?;
        let rows = stmt.query_map([], category_from_row)?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    pub fn category(&self, id: i64) -> Result<Option<Category>> {
        Ok(self
            .conn
            .query_row(
                "SELECT id, name, created_at FROM categories WHERE id = ?1",
                [id],
                category_from_row,
            )
            .optional()?)
    }

    pub fn add_category(&self, name: &str) -> Result<Category> {
        let name = validate_category_name(name)?;
        self.conn.execute("INSERT INTO categories (name) VALUES (?1)", [&name])?;
        let id = self.conn.last_insert_rowid();
        self.category(id)?.ok_or_else(|| Error::NotFound(format!("categoría {id}")))
    }

    pub fn update_category(&self, id: i64, name: &str) -> Result<()> {
        let name = validate_category_name(name)?;
        let changed = self
            .conn
            .execute("UPDATE categories SET name = ?1 WHERE id = ?2", params![name, id])?;
        if changed == 0 {
            return Err(Error::NotFound(format!("categoría {id}")));
        }
        Ok(())
    }

    /// Borra la categoría; sus reseñas quedan "sin categoría".
    pub fn delete_category(&mut self, id: i64) -> Result<()> {
        let tx = self.conn.transaction()?;
        tx.execute("UPDATE reviews SET category_id = NULL WHERE category_id = ?1", [id])?;
        tx.execute("DELETE FROM categories WHERE id = ?1", [id])?;
        tx.commit()?;
        Ok(())
    }

    // ---------------- Reseñas ----------------

    /// Todas las reseñas, de la más reciente a la más antigua.
    pub fn reviews(&self) -> Result<Vec<Review>> {
        let sql = format!("{REVIEW_SELECT} ORDER BY r.created_at DESC, r.id DESC");
        let mut stmt = self.conn.prepare(&sql)?;
        let rows = stmt.query_map([], review_from_row)?;
        Ok(rows.collect::<rusqlite::Result<_>>()?)
    }

    pub fn review(&self, id: i64) -> Result<Option<Review>> {
        let sql = format!("{REVIEW_SELECT} WHERE r.id = ?1");
        Ok(self.conn.query_row(&sql, [id], review_from_row).optional()?)
    }

    pub fn find_review_by_title(&self, title: &str) -> Result<Option<TitleMatch>> {
        let key = title_key(title);
        if key.is_empty() {
            return Ok(None);
        }
        // Comparamos en Rust porque LOWER()/NOCASE de SQLite solo entienden ASCII.
        let mut stmt = self.conn.prepare("SELECT id, title FROM reviews")?;
        let mut rows = stmt.query([])?;
        while let Some(row) = rows.next()? {
            let t: String = row.get(1)?;
            if title_key(&t) == key {
                return Ok(Some(TitleMatch { id: row.get(0)?, title: t }));
            }
        }
        Ok(None)
    }

    pub fn add_review(&self, new: NewReview) -> Result<i64> {
        let title = validate_title(&new.title)?;
        if let Some(existing) = self.find_review_by_title(&title)? {
            return Err(Error::Invalid(format!(
                "Ya existe una valoración con el título \"{}\".",
                existing.title
            )));
        }
        let score = validate_score(new.score)?;
        self.ensure_category(new.category_id)?;
        let image_path = self.normalize_image(new.image_path)?;
        self.conn.execute(
            "INSERT INTO reviews (title, category_id, score, image_path, notes) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![title, new.category_id, score, image_path, clean_notes(new.notes)],
        )?;
        Ok(self.conn.last_insert_rowid())
    }

    pub fn update_review(&self, id: i64, patch: ReviewPatch) -> Result<()> {
        let current = self
            .review(id)?
            .ok_or_else(|| Error::NotFound(format!("reseña {id}")))?;

        let title = match patch.title {
            Some(t) => {
                let t = validate_title(&t)?;
                if let Some(other) = self.find_review_by_title(&t)? {
                    if other.id != id {
                        return Err(Error::Invalid(format!(
                            "Ya existe una valoración con el título \"{}\".",
                            other.title
                        )));
                    }
                }
                t
            }
            None => current.title.clone(),
        };
        let category_id = patch.category_id.unwrap_or(current.category_id);
        self.ensure_category(category_id)?;
        let score = match patch.score {
            Some(s) => validate_score(Some(s))?,
            None => current.score,
        };
        let notes = match patch.notes {
            Some(n) => clean_notes(n),
            None => current.notes.clone(),
        };
        let (image_path, replaced) = match patch.image_path {
            Some(new_image) => {
                let new_image = self.normalize_image(new_image)?;
                let replaced = (current.image_path != new_image).then(|| current.image_path.clone()).flatten();
                (new_image, replaced)
            }
            None => (current.image_path.clone(), None),
        };

        self.conn.execute(
            "UPDATE reviews SET title = ?1, category_id = ?2, score = ?3, notes = ?4, image_path = ?5 WHERE id = ?6",
            params![title, category_id, score, notes, image_path, id],
        )?;
        if let Some(old) = replaced {
            self.delete_image_if_unused(&old)?;
        }
        Ok(())
    }

    /// Borra la reseña y su imagen (si ninguna otra la usa). Idempotente.
    pub fn delete_review(&self, id: i64) -> Result<()> {
        let image: Option<String> = self
            .conn
            .query_row("SELECT image_path FROM reviews WHERE id = ?1", [id], |r| r.get(0))
            .optional()?
            .flatten();
        self.conn.execute("DELETE FROM reviews WHERE id = ?1", [id])?;
        if let Some(img) = image {
            self.delete_image_if_unused(&img)?;
        }
        Ok(())
    }

    // ---------------- Utilidades internas ----------------

    fn ensure_category(&self, category_id: Option<i64>) -> Result<()> {
        if let Some(cid) = category_id {
            if self.category(cid)?.is_none() {
                return Err(Error::Invalid(format!("La categoría {cid} no existe")));
            }
        }
        Ok(())
    }

    /// data: URL → archivo en el almacén. URLs http y nombres de archivo se guardan tal cual.
    pub(crate) fn normalize_image(&self, image: Option<String>) -> Result<Option<String>> {
        match image.map(|s| s.trim().to_owned()).filter(|s| !s.is_empty()) {
            None => Ok(None),
            Some(s) if s.starts_with("data:") => Ok(Some(self.images.save_base64(&s)?)),
            Some(s) => Ok(Some(s)),
        }
    }

    fn delete_image_if_unused(&self, image_path: &str) -> Result<()> {
        if !images::is_local_name(image_path) {
            return Ok(());
        }
        let in_use: bool = self.conn.query_row(
            "SELECT EXISTS(SELECT 1 FROM reviews WHERE image_path = ?1)",
            [image_path],
            |r| r.get(0),
        )?;
        if !in_use {
            self.images.delete(image_path)?;
        }
        Ok(())
    }
}

fn category_from_row(row: &Row<'_>) -> rusqlite::Result<Category> {
    Ok(Category { id: row.get(0)?, name: row.get(1)?, created_at: row.get(2)? })
}

fn review_from_row(row: &Row<'_>) -> rusqlite::Result<Review> {
    Ok(Review {
        id: row.get(0)?,
        title: row.get(1)?,
        category_id: row.get(2)?,
        category: row.get(3)?,
        score: row.get(4)?,
        image_path: row.get(5)?,
        notes: row.get(6)?,
        created_at: row.get(7)?,
    })
}

#[cfg(test)]
pub(crate) mod tests {
    use super::*;
    use base64::{engine::general_purpose::STANDARD, Engine as _};

    pub(crate) const PNG: &[u8] = &[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0];

    pub(crate) fn lib() -> (tempfile::TempDir, Library) {
        let dir = tempfile::tempdir().unwrap();
        let images = ImageStore::new(dir.path().join("images")).unwrap();
        let lib = Library::open(&dir.path().join("data.db"), images).unwrap();
        (dir, lib)
    }

    fn new_review(title: &str, category_id: Option<i64>) -> NewReview {
        NewReview { title: title.into(), category_id, score: Some(8.5), ..Default::default() }
    }

    #[test]
    fn fresh_db_is_seeded_and_versioned() {
        let (_d, lib) = lib();
        let names: Vec<_> = lib.categories().unwrap().into_iter().map(|c| c.name).collect();
        assert_eq!(names.len(), DEFAULT_CATEGORIES.len());
        assert!(names.contains(&"Película".to_string()));
        assert_eq!(lib.schema_version().unwrap(), SCHEMA_VERSION);
    }

    #[test]
    fn reopening_does_not_reseed() {
        let dir = tempfile::tempdir().unwrap();
        let db = dir.path().join("data.db");
        {
            let mut lib = Library::open(&db, ImageStore::new(dir.path().join("i")).unwrap()).unwrap();
            let first = lib.categories().unwrap()[0].id;
            lib.delete_category(first).unwrap();
        }
        let lib = Library::open(&db, ImageStore::new(dir.path().join("i")).unwrap()).unwrap();
        assert_eq!(lib.categories().unwrap().len(), DEFAULT_CATEGORIES.len() - 1);
    }

    #[test]
    fn opens_legacy_electron_database() {
        let dir = tempfile::tempdir().unwrap();
        let db = dir.path().join("data.db");
        {
            let conn = Connection::open(&db).unwrap();
            // sql.js en Electron tenía foreign_keys desactivado por defecto.
            conn.pragma_update(None, "foreign_keys", "OFF").unwrap();
            conn.execute_batch(SCHEMA_V1).unwrap();
            conn.execute_batch(
                "INSERT INTO categories (id, name) VALUES (7, 'Dorama');
                 INSERT INTO reviews (title, category_id, score, image_path) VALUES ('Goblin', 7, 9.5, NULL);
                 INSERT INTO reviews (title, category_id, score) VALUES ('Huérfana', 99, 3);",
            )
            .unwrap();
            let data_url = format!("data:image/png;base64,{}", STANDARD.encode(PNG));
            conn.execute("INSERT INTO reviews (title, image_path) VALUES ('Inline', ?1)", [data_url])
                .unwrap();
        }
        let lib = Library::open(&db, ImageStore::new(dir.path().join("images")).unwrap()).unwrap();
        // No se siembran categorías sobre datos existentes.
        assert_eq!(lib.categories().unwrap().len(), 1);
        let reviews = lib.reviews().unwrap();
        assert_eq!(reviews.len(), 3);
        let goblin = reviews.iter().find(|r| r.title == "Goblin").unwrap();
        assert_eq!(goblin.category.as_deref(), Some("Dorama"));
        // Referencia rota limpiada por la migración v2.
        assert_eq!(reviews.iter().find(|r| r.title == "Huérfana").unwrap().category_id, None);
        // data: URL convertida en archivo.
        let inline = reviews.iter().find(|r| r.title == "Inline").unwrap();
        let name = inline.image_path.as_deref().unwrap();
        assert!(images::is_local_name(name) && lib.images().exists(name));
    }

    #[test]
    fn category_crud_and_delete_unlinks_reviews() {
        let (_d, mut lib) = lib();
        let cat = lib.add_category("  Documental ").unwrap();
        assert_eq!(cat.name, "Documental");
        lib.update_category(cat.id, "Docs").unwrap();
        assert_eq!(lib.category(cat.id).unwrap().unwrap().name, "Docs");
        assert!(lib.update_category(9999, "x").is_err());
        assert!(lib.add_category("   ").is_err());

        let rid = lib.add_review(new_review("Planet Earth", Some(cat.id))).unwrap();
        lib.delete_category(cat.id).unwrap();
        let r = lib.review(rid).unwrap().unwrap();
        assert_eq!(r.category_id, None);
        assert_eq!(r.category, None);
    }

    #[test]
    fn review_crud_with_inline_image() {
        let (_d, lib) = lib();
        let cat = lib.categories().unwrap()[0].clone();
        let data_url = format!("data:image/png;base64,{}", STANDARD.encode(PNG));
        let id = lib
            .add_review(NewReview {
                title: "Crash Landing on You".into(),
                category_id: Some(cat.id),
                score: Some(9.5),
                image_path: Some(data_url),
                notes: Some("Precioso".into()),
            })
            .unwrap();
        let r = lib.review(id).unwrap().unwrap();
        let img = r.image_path.clone().unwrap();
        assert!(lib.images().exists(&img));
        assert_eq!(r.category.as_deref(), Some(cat.name.as_str()));

        lib.update_review(
            id,
            ReviewPatch { score: Some(10.0), notes: Some(None), category_id: Some(None), ..Default::default() },
        )
        .unwrap();
        let r = lib.review(id).unwrap().unwrap();
        assert_eq!((r.score, r.notes, r.category_id), (Some(10.0), None, None));
        assert_eq!(r.image_path.as_deref(), Some(img.as_str()));

        lib.delete_review(id).unwrap();
        assert!(lib.review(id).unwrap().is_none());
        assert!(!lib.images().exists(&img));
        lib.delete_review(id).unwrap();
    }

    #[test]
    fn replacing_image_deletes_old_file() {
        let (_d, lib) = lib();
        let first = lib.images().save(PNG).unwrap();
        let id = lib
            .add_review(NewReview { title: "A".into(), image_path: Some(first.clone()), ..Default::default() })
            .unwrap();
        lib.update_review(
            id,
            ReviewPatch { image_path: Some(Some("https://image.tmdb.org/t/p/w500/x.jpg".into())), ..Default::default() },
        )
        .unwrap();
        assert!(!lib.images().exists(&first));
    }

    #[test]
    fn titles_are_unique_case_insensitive_unicode() {
        let (_d, lib) = lib();
        lib.add_review(new_review("Película Única", None)).unwrap();
        assert_eq!(lib.find_review_by_title("  PELÍCULA única ").unwrap().unwrap().title, "Película Única");
        assert!(lib.add_review(new_review("película única", None)).is_err());
        assert!(lib.find_review_by_title("Otra").unwrap().is_none());
    }

    #[test]
    fn rejects_invalid_input() {
        let (_d, lib) = lib();
        assert!(lib.add_review(new_review("  ", None)).is_err());
        assert!(lib.add_review(new_review("X", Some(424242))).is_err());
        assert!(lib
            .add_review(NewReview { title: "Y".into(), score: Some(11.0), ..Default::default() })
            .is_err());
    }

    #[test]
    fn lists_all_reviews_newest_first() {
        let (_d, lib) = lib();
        for i in 0..30 {
            lib.add_review(new_review(&format!("Serie {i}"), None)).unwrap();
        }
        let all = lib.reviews().unwrap();
        assert_eq!(all.len(), 30, "sin el LIMIT 20 de la versión Electron");
        assert_eq!(all[0].title, "Serie 29");
    }
}
