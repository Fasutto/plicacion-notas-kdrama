//! Núcleo de Notees: modelo de datos, SQLite, almacén de imágenes,
//! backups JSON, migración de datos de Electron y cliente TMDB.
//!
//! No depende de Tauri para poder probarse con `cargo test` y reutilizarse
//! tal cual en la versión móvil.

pub mod backup;
pub mod db;
pub mod error;
pub mod images;
pub mod legacy;
pub mod models;
pub mod tmdb;

pub use backup::ImportSummary;
pub use db::Library;
pub use error::{Error, Result};
pub use images::ImageStore;
pub use models::{Category, NewReview, Review, ReviewPatch, TitleMatch};
pub use tmdb::{TitleSuggestion, TmdbClient};

/// Nombre del archivo SQLite dentro del directorio de datos.
pub const DB_FILE: &str = "data.db";
/// Carpeta de imágenes dentro del directorio de datos.
pub const IMAGES_DIR: &str = "images";
