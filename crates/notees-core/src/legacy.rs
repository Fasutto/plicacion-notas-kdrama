//! Migración única de los datos de la versión Electron (`%APPDATA%\notees`)
//! al directorio de datos de Tauri. No borra nada del origen.

use std::fs;
use std::path::{Path, PathBuf};

use crate::error::Result;
use crate::images::validate_name;
use crate::{DB_FILE, IMAGES_DIR};

/// Si `target_dir` todavía no tiene base de datos, copia la primera encontrada
/// en `candidates` (junto con sus imágenes). Devuelve el origen usado.
pub fn migrate_legacy_data(target_dir: &Path, candidates: &[PathBuf]) -> Result<Option<PathBuf>> {
    let target_db = target_dir.join(DB_FILE);
    if target_db.exists() {
        return Ok(None);
    }
    let Some(source) = candidates.iter().find(|c| c.join(DB_FILE).is_file()) else {
        return Ok(None);
    };

    let target_images = target_dir.join(IMAGES_DIR);
    fs::create_dir_all(&target_images)?;

    // Imágenes primero: la BD es lo último que se copia y marca la migración como completa.
    let source_images = source.join(IMAGES_DIR);
    if source_images.is_dir() {
        for entry in fs::read_dir(&source_images)? {
            let entry = entry?;
            let name = entry.file_name();
            let Some(name) = name.to_str() else { continue };
            if validate_name(name).is_err() || !entry.file_type()?.is_file() {
                continue;
            }
            let dest = target_images.join(name);
            if !dest.exists() {
                fs::copy(entry.path(), dest)?;
            }
        }
    }

    let tmp = target_dir.join(format!("{DB_FILE}.migrating"));
    fs::copy(source.join(DB_FILE), &tmp)?;
    fs::rename(&tmp, &target_db)?;
    Ok(Some(source.clone()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn copies_db_and_images_once() {
        let root = tempfile::tempdir().unwrap();
        let old = root.path().join("notees");
        fs::create_dir_all(old.join(IMAGES_DIR)).unwrap();
        fs::write(old.join(DB_FILE), b"sqlite").unwrap();
        fs::write(old.join(IMAGES_DIR).join("1_a.jpg"), b"img").unwrap();
        fs::write(old.join(IMAGES_DIR).join("..bad"), b"x").unwrap();

        let new = root.path().join("com.notees.app");
        let missing = root.path().join("valoraciones-desktop");
        let from = migrate_legacy_data(&new, &[missing, old.clone()]).unwrap();
        assert_eq!(from, Some(old.clone()));
        assert_eq!(fs::read(new.join(DB_FILE)).unwrap(), b"sqlite");
        assert!(new.join(IMAGES_DIR).join("1_a.jpg").is_file());
        assert!(!new.join(IMAGES_DIR).join("..bad").exists());
        assert!(old.join(DB_FILE).is_file(), "el origen no se toca");

        // Segunda vez: ya hay BD, no hace nada.
        fs::write(old.join(DB_FILE), b"changed").unwrap();
        assert_eq!(migrate_legacy_data(&new, &[old]).unwrap(), None);
        assert_eq!(fs::read(new.join(DB_FILE)).unwrap(), b"sqlite");
    }

    #[test]
    fn nothing_to_migrate() {
        let root = tempfile::tempdir().unwrap();
        assert_eq!(migrate_legacy_data(root.path(), &[root.path().join("nope")]).unwrap(), None);
    }
}
