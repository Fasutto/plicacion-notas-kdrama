use std::fs;
use std::path::Path;

fn main() {
    println!("cargo:rerun-if-changed=../.env");
    println!("cargo:rerun-if-env-changed=TMDB_API_KEY");

    if std::env::var("TMDB_API_KEY").ok().filter(|v| !v.trim().is_empty()).is_none() {
        let env_path = Path::new("../.env");
        if let Ok(content) = fs::read_to_string(env_path) {
            for line in content.lines() {
                let line = line.trim();
                if line.is_empty() || line.starts_with('#') {
                    continue;
                }
                if let Some((k, v)) = line.split_once('=') {
                    if k.trim() == "TMDB_API_KEY" {
                        let val = v.trim().trim_matches('"').trim_matches('\'');
                        if !val.is_empty() && val != "tu_api_key_aqui" {
                            println!("cargo:rustc-env=TMDB_API_KEY={val}");
                        }
                        break;
                    }
                }
            }
        }
    }

    tauri_build::build()
}
