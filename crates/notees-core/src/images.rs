use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

use base64::{engine::general_purpose::STANDARD, Engine as _};

use crate::error::{invalid, Error, Result};

/// Tamaño máximo aceptado para una imagen (pósters y fotos del usuario).
pub const MAX_IMAGE_BYTES: usize = 15 * 1024 * 1024;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ImageKind {
    Jpeg,
    Png,
    Gif,
    Webp,
    Bmp,
    Avif,
}

impl ImageKind {
    pub fn ext(self) -> &'static str {
        match self {
            ImageKind::Jpeg => "jpg",
            ImageKind::Png => "png",
            ImageKind::Gif => "gif",
            ImageKind::Webp => "webp",
            ImageKind::Bmp => "bmp",
            ImageKind::Avif => "avif",
        }
    }

    pub fn mime(self) -> &'static str {
        match self {
            ImageKind::Jpeg => "image/jpeg",
            ImageKind::Png => "image/png",
            ImageKind::Gif => "image/gif",
            ImageKind::Webp => "image/webp",
            ImageKind::Bmp => "image/bmp",
            ImageKind::Avif => "image/avif",
        }
    }
}

/// Detecta el formato por los primeros bytes (no confiamos en la extensión).
pub fn sniff(bytes: &[u8]) -> Option<ImageKind> {
    match bytes {
        [0xFF, 0xD8, 0xFF, ..] => Some(ImageKind::Jpeg),
        [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, ..] => Some(ImageKind::Png),
        [b'G', b'I', b'F', b'8', ..] => Some(ImageKind::Gif),
        [b'R', b'I', b'F', b'F', _, _, _, _, b'W', b'E', b'B', b'P', ..] => Some(ImageKind::Webp),
        [b'B', b'M', ..] => Some(ImageKind::Bmp),
        [_, _, _, _, b'f', b't', b'y', b'p', b'a', b'v', b'i', b'f' | b's', ..] => Some(ImageKind::Avif),
        _ => None,
    }
}

fn mime_from_name(name: &str) -> &'static str {
    let ext = name.rsplit_once('.').map(|(_, e)| e.to_ascii_lowercase());
    match ext.as_deref() {
        Some("jpg" | "jpeg") => "image/jpeg",
        Some("png") => "image/png",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        Some("avif") => "image/avif",
        _ => "application/octet-stream",
    }
}

/// Solo nombres planos generados por la app: sin rutas, sin `..`.
pub fn validate_name(name: &str) -> Result<()> {
    let ok = !name.is_empty()
        && name.len() <= 255
        && !name.starts_with('.')
        && !name.contains("..")
        && name
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'));
    if ok {
        Ok(())
    } else {
        Err(invalid(format!("Nombre de imagen inválido: {name}")))
    }
}

/// `true` si `image_path` apunta a un archivo del almacén (no URL ni data:).
pub fn is_local_name(image_path: &str) -> bool {
    !image_path.starts_with("http") && !image_path.starts_with("data:") && validate_name(image_path).is_ok()
}

/// Decodifica `data:image/...;base64,XXXX` o base64 "pelado".
pub fn decode_base64_image(input: &str) -> Result<Vec<u8>> {
    let payload = match input.strip_prefix("data:") {
        Some(rest) => {
            let (header, data) = rest
                .split_once(',')
                .ok_or_else(|| invalid("Data URL inválida"))?;
            if !header.ends_with(";base64") {
                return Err(invalid("Solo se admiten data URLs en base64"));
            }
            data
        }
        None => input,
    };
    let cleaned: String = payload.chars().filter(|c| !c.is_whitespace()).collect();
    if cleaned.len() / 4 * 3 > MAX_IMAGE_BYTES + 3 {
        return Err(invalid("La imagen supera el tamaño máximo (15 MB)"));
    }
    STANDARD
        .decode(cleaned.as_bytes())
        .map_err(|e| invalid(format!("Base64 inválido: {e}")))
}

#[derive(Debug, Clone)]
pub struct ImageStore {
    dir: PathBuf,
}

impl ImageStore {
    pub fn new(dir: impl Into<PathBuf>) -> Result<Self> {
        let dir = dir.into();
        fs::create_dir_all(&dir)?;
        Ok(Self { dir })
    }

    pub fn dir(&self) -> &Path {
        &self.dir
    }

    pub fn path_of(&self, name: &str) -> Result<PathBuf> {
        validate_name(name)?;
        Ok(self.dir.join(name))
    }

    pub fn exists(&self, name: &str) -> bool {
        self.path_of(name).map(|p| p.is_file()).unwrap_or(false)
    }

    /// Guarda los bytes con un nombre único y devuelve ese nombre.
    pub fn save(&self, bytes: &[u8]) -> Result<String> {
        if bytes.len() > MAX_IMAGE_BYTES {
            return Err(invalid("La imagen supera el tamaño máximo (15 MB)"));
        }
        let kind = sniff(bytes).ok_or_else(|| invalid("Formato de imagen no soportado"))?;
        let millis = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_millis())
            .unwrap_or_default();
        let id = uuid::Uuid::new_v4().simple().to_string();
        let name = format!("{millis}_{}.{}", &id[..16], kind.ext());
        fs::write(self.dir.join(&name), bytes)?;
        Ok(name)
    }

    pub fn save_base64(&self, input: &str) -> Result<String> {
        self.save(&decode_base64_image(input)?)
    }

    /// Copia un archivo externo al almacén conservando el nombre (si es válido).
    pub fn import_file(&self, src: &Path, name: &str) -> Result<()> {
        let dest = self.path_of(name)?;
        if !dest.exists() {
            fs::copy(src, dest)?;
        }
        Ok(())
    }

    pub fn read(&self, name: &str) -> Result<(Vec<u8>, &'static str)> {
        let path = self.path_of(name)?;
        let bytes = fs::read(&path).map_err(|e| match e.kind() {
            std::io::ErrorKind::NotFound => Error::NotFound(name.to_owned()),
            _ => Error::Io(e),
        })?;
        let mime = sniff(&bytes).map(ImageKind::mime).unwrap_or_else(|| mime_from_name(name));
        Ok((bytes, mime))
    }

    pub fn delete(&self, name: &str) -> Result<()> {
        match fs::remove_file(self.path_of(name)?) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.into()),
            _ => Ok(()),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    pub(crate) const PNG_1PX: &[u8] = &[
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D, b'I', b'H', b'D', b'R',
    ];

    #[test]
    fn rejects_path_traversal() {
        for bad in ["../x.jpg", "a/b.jpg", "a\\b.jpg", "C:x.jpg", ".hidden", "", "x..jpg"] {
            assert!(validate_name(bad).is_err(), "{bad}");
        }
        assert!(validate_name("1700000000000_abcdef0123456789.jpg").is_ok());
        assert!(validate_name("1700000000000_tmdb-image.JPEG").is_ok());
    }

    #[test]
    fn save_read_delete_roundtrip() {
        let dir = tempfile::tempdir().unwrap();
        let store = ImageStore::new(dir.path().join("images")).unwrap();
        let name = store.save(PNG_1PX).unwrap();
        assert!(name.ends_with(".png"));
        let (bytes, mime) = store.read(&name).unwrap();
        assert_eq!(bytes, PNG_1PX);
        assert_eq!(mime, "image/png");
        store.delete(&name).unwrap();
        assert!(!store.exists(&name));
        store.delete(&name).unwrap(); // idempotente
    }

    #[test]
    fn rejects_non_images() {
        let dir = tempfile::tempdir().unwrap();
        let store = ImageStore::new(dir.path()).unwrap();
        assert!(store.save(b"<svg onload=alert(1)>").is_err());
    }

    #[test]
    fn decodes_data_urls() {
        let b64 = STANDARD.encode(PNG_1PX);
        assert_eq!(decode_base64_image(&format!("data:image/png;base64,{b64}")).unwrap(), PNG_1PX);
        assert_eq!(decode_base64_image(&b64).unwrap(), PNG_1PX);
        assert!(decode_base64_image("data:image/png,raw").is_err());
    }
}
