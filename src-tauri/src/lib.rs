mod commands;

use std::sync::Mutex;

use commands::AppState;
use notees_core::legacy::migrate_legacy_data;
use notees_core::{ImageStore, Library, TmdbClient, DB_FILE, IMAGES_DIR};
use tauri::Manager;

fn tmdb_api_key() -> Option<String> {
    std::env::var("TMDB_API_KEY")
        .ok()
        .filter(|k| !k.trim().is_empty())
        .or_else(|| option_env!("TMDB_API_KEY").map(String::from))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    #[allow(unused_mut)]
    let mut builder = tauri::Builder::default()
        .plugin(
            tauri_plugin_log::Builder::default()
                .level(log::LevelFilter::Info)
                .build(),
        )
        .plugin(tauri_plugin_dialog::init());

    #[cfg(not(any(target_os = "android", target_os = "ios")))]
    {
        builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }));
    }

    builder
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;

            if let Ok(config_dir) = app.path().config_dir() {
                let candidates = [
                    config_dir.join("notees"),
                    config_dir.join("valoraciones-desktop"),
                ];
                match migrate_legacy_data(&app_data_dir, &candidates) {
                    Ok(Some(from)) => {
                        log::info!("Datos migrados desde Electron: {}", from.display());
                    }
                    Ok(None) => {}
                    Err(err) => {
                        log::warn!("No se pudieron migrar datos de Electron: {err}");
                    }
                }
            }

            let images = ImageStore::new(app_data_dir.join(IMAGES_DIR))?;
            let library = Library::open(&app_data_dir.join(DB_FILE), images)?;
            let tmdb = TmdbClient::new(tmdb_api_key())?;

            app.manage(AppState { library: Mutex::new(library), tmdb });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::get_categories,
            commands::add_category,
            commands::update_category,
            commands::delete_category,
            commands::get_recent_reviews,
            commands::add_review,
            commands::update_review,
            commands::delete_review,
            commands::find_review_by_title,
            commands::save_image,
            commands::get_image_path,
            commands::read_image_base64,
            commands::download_image_from_url,
            commands::search_tmdb,
            commands::export_data,
            commands::import_data,
            commands::export_embedded_backup,
            commands::save_social_card,
        ])
        .run(tauri::generate_context!())
        .expect("error al iniciar Notees");
}
