use std::fs;
use std::sync::Mutex;

use base64::{engine::general_purpose::STANDARD, Engine as _};
use notees_core::images::{decode_base64_image, sniff, ImageKind};
use notees_core::{
    Category, Error, ImportSummary, Library, NewReview, Review, ReviewPatch, TitleMatch,
    TitleSuggestion, TmdbClient,
};
use serde::Serialize;
use tauri::{AppHandle, Manager, State};
use tauri_plugin_dialog::DialogExt;

pub struct AppState {
    pub library: Mutex<Library>,
    pub tmdb: TmdbClient,
}

#[derive(Debug, Serialize)]
pub struct CmdError {
    pub code: &'static str,
    pub message: String,
}

impl From<Error> for CmdError {
    fn from(err: Error) -> Self {
        Self { code: err.code(), message: err.to_string() }
    }
}

impl CmdError {
    fn internal(msg: impl Into<String>) -> Self {
        Self { code: "internal", message: msg.into() }
    }
}

type CmdResult<T> = std::result::Result<T, CmdError>;

fn lock_lib<'a>(state: &'a State<'_, AppState>) -> CmdResult<std::sync::MutexGuard<'a, Library>> {
    state
        .library
        .lock()
        .map_err(|_| CmdError::internal("Estado interno bloqueado"))
}

#[derive(Serialize)]
pub struct SuccessResponse {
    pub success: bool,
}

#[derive(Serialize)]
pub struct IdResponse {
    pub id: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub backup_path: Option<String>,
}

#[derive(Serialize)]
pub struct SavedImageResponse {
    pub filename: String,
}

#[derive(Serialize)]
pub struct ImagePathResponse {
    pub path: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageBase64Response {
    pub base64: String,
    pub mime_type: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadedImageResponse {
    pub base64: String,
    pub mime_type: String,
    pub success: bool,
}

#[derive(Serialize)]
pub struct ExportResponse {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub canceled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Serialize)]
pub struct ImportResponse {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub canceled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub imported: Option<ImportSummary>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Serialize)]
pub struct SaveFileResponse {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub canceled: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
}

// ---------------- Categorías ----------------

#[tauri::command]
pub fn get_categories(state: State<'_, AppState>) -> CmdResult<Vec<Category>> {
    Ok(lock_lib(&state)?.categories()?)
}

#[tauri::command]
pub fn add_category(state: State<'_, AppState>, name: String) -> CmdResult<Category> {
    Ok(lock_lib(&state)?.add_category(&name)?)
}

#[tauri::command]
pub fn update_category(
    state: State<'_, AppState>,
    id: i64,
    name: String,
) -> CmdResult<SuccessResponse> {
    lock_lib(&state)?.update_category(id, &name)?;
    Ok(SuccessResponse { success: true })
}

#[tauri::command]
pub fn delete_category(state: State<'_, AppState>, id: i64) -> CmdResult<SuccessResponse> {
    lock_lib(&state)?.delete_category(id)?;
    Ok(SuccessResponse { success: true })
}

// ---------------- Reseñas ----------------

#[tauri::command]
pub fn get_recent_reviews(state: State<'_, AppState>) -> CmdResult<Vec<Review>> {
    Ok(lock_lib(&state)?.reviews()?)
}

fn run_auto_backup(app: &AppHandle, lib: &Library) -> Option<String> {
    let target_dir = if cfg!(target_os = "android") {
        app.path().app_data_dir().ok().map(|d| d.join("backups"))
    } else {
        app.path()
            .document_dir()
            .ok()
            .map(|d| d.join("Notees"))
            .or_else(|| app.path().app_data_dir().ok().map(|d| d.join("backups")))
    };

    let dir = target_dir?;
    match lib.write_auto_backup(&dir) {
        Ok(path) => {
            log::info!("Respaldo automático actualizado en {}", path.display());
            Some(path.to_string_lossy().into_owned())
        }
        Err(err) => {
            log::warn!("No se pudo actualizar el respaldo automático: {err}");
            None
        }
    }
}

#[tauri::command]
pub fn add_review(
    app: AppHandle,
    state: State<'_, AppState>,
    review: NewReview,
) -> CmdResult<IdResponse> {
    let lib = lock_lib(&state)?;
    let id = lib.add_review(review)?;
    let backup_path = run_auto_backup(&app, &lib);
    Ok(IdResponse { id, backup_path })
}

#[tauri::command]
pub fn export_embedded_backup(state: State<'_, AppState>) -> CmdResult<String> {
    Ok(lock_lib(&state)?.export_embedded_json()?)
}

#[tauri::command]
pub fn update_review(
    state: State<'_, AppState>,
    id: i64,
    data: ReviewPatch,
) -> CmdResult<SuccessResponse> {
    lock_lib(&state)?.update_review(id, data)?;
    Ok(SuccessResponse { success: true })
}

#[tauri::command]
pub fn delete_review(state: State<'_, AppState>, id: i64) -> CmdResult<SuccessResponse> {
    lock_lib(&state)?.delete_review(id)?;
    Ok(SuccessResponse { success: true })
}

#[tauri::command]
pub fn find_review_by_title(
    state: State<'_, AppState>,
    title: String,
) -> CmdResult<Option<TitleMatch>> {
    Ok(lock_lib(&state)?.find_review_by_title(&title)?)
}

// ---------------- Imágenes ----------------

#[tauri::command]
pub fn save_image(state: State<'_, AppState>, base64: String) -> CmdResult<SavedImageResponse> {
    let filename = lock_lib(&state)?.images().save_base64(&base64)?;
    Ok(SavedImageResponse { filename })
}

#[tauri::command]
pub fn get_image_path(
    state: State<'_, AppState>,
    filename: String,
) -> CmdResult<ImagePathResponse> {
    let lib = lock_lib(&state)?;
    let path = lib.images().path_of(&filename)?;
    if path.is_file() {
        Ok(ImagePathResponse { path: Some(path.to_string_lossy().into_owned()) })
    } else {
        Ok(ImagePathResponse { path: None })
    }
}

#[tauri::command]
pub fn read_image_base64(
    state: State<'_, AppState>,
    filename: String,
) -> CmdResult<ImageBase64Response> {
    let (bytes, mime) = lock_lib(&state)?.images().read(&filename)?;
    Ok(ImageBase64Response { base64: STANDARD.encode(bytes), mime_type: mime.to_owned() })
}

// ---------------- TMDB ----------------

#[tauri::command]
pub async fn download_image_from_url(
    state: State<'_, AppState>,
    url: String,
) -> CmdResult<DownloadedImageResponse> {
    let bytes = state.tmdb.download_image(&url).await?;
    let mime = sniff(&bytes).map(ImageKind::mime).unwrap_or("image/jpeg");
    Ok(DownloadedImageResponse {
        base64: STANDARD.encode(bytes),
        mime_type: mime.to_owned(),
        success: true,
    })
}

#[tauri::command]
pub async fn search_tmdb(
    state: State<'_, AppState>,
    query: String,
    language: Option<String>,
) -> CmdResult<Vec<TitleSuggestion>> {
    let lang = language.as_deref().unwrap_or("es-MX");
    Ok(state.tmdb.search_with_lang(&query, lang).await?)
}

// ---------------- Export / Import / Social Card ----------------

#[tauri::command]
pub async fn export_data(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CmdResult<ExportResponse> {
    let handle = app.clone();
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        handle
            .dialog()
            .file()
            .set_title("Exportar datos")
            .set_file_name("valoraciones-backup.json")
            .add_filter("JSON", &["json"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| CmdError::internal(e.to_string()))?;

    let Some(file_path) = chosen else {
        return Ok(ExportResponse {
            success: false,
            canceled: Some(true),
            path: None,
            error: None,
        });
    };

    let path = file_path
        .into_path()
        .map_err(|e| CmdError::internal(format!("Ruta inválida: {e}")))?;

    match lock_lib(&state)?.export_to(&path) {
        Ok(saved) => Ok(ExportResponse {
            success: true,
            canceled: None,
            path: Some(saved.to_string_lossy().into_owned()),
            error: None,
        }),
        Err(err) => Ok(ExportResponse {
            success: false,
            canceled: None,
            path: None,
            error: Some(err.to_string()),
        }),
    }
}

#[tauri::command]
pub async fn import_data(
    app: AppHandle,
    state: State<'_, AppState>,
) -> CmdResult<ImportResponse> {
    let handle = app.clone();
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        handle
            .dialog()
            .file()
            .set_title("Importar datos")
            .add_filter("JSON", &["json"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| CmdError::internal(e.to_string()))?;

    let Some(file_path) = chosen else {
        return Ok(ImportResponse {
            success: false,
            canceled: Some(true),
            imported: None,
            error: None,
        });
    };

    let path = file_path
        .into_path()
        .map_err(|e| CmdError::internal(format!("Ruta inválida: {e}")))?;

    match lock_lib(&state)?.import_from(&path) {
        Ok(summary) => Ok(ImportResponse {
            success: true,
            canceled: None,
            imported: Some(summary),
            error: None,
        }),
        Err(err) => Ok(ImportResponse {
            success: false,
            canceled: None,
            imported: None,
            error: Some(err.to_string()),
        }),
    }
}

#[tauri::command]
pub async fn save_social_card(
    app: AppHandle,
    filename: String,
    data_url: String,
) -> CmdResult<SaveFileResponse> {
    let bytes = decode_base64_image(&data_url)?;
    let default_name = if filename.trim().is_empty() {
        "notees-card.png".to_owned()
    } else {
        filename
    };
    let handle = app.clone();
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        handle
            .dialog()
            .file()
            .set_title("Guardar Social Card")
            .set_file_name(&default_name)
            .add_filter("Imagen PNG", &["png"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| CmdError::internal(e.to_string()))?;

    let Some(file_path) = chosen else {
        return Ok(SaveFileResponse { success: false, canceled: Some(true), path: None });
    };

    let path = file_path
        .into_path()
        .map_err(|e| CmdError::internal(format!("Ruta inválida: {e}")))?;
    fs::write(&path, bytes).map_err(Error::from)?;
    Ok(SaveFileResponse {
        success: true,
        canceled: None,
        path: Some(path.to_string_lossy().into_owned()),
    })
}
