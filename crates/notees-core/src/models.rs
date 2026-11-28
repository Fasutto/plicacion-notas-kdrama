use serde::{de, Deserialize, Deserializer, Serialize};

use crate::error::{invalid, Result};

pub const MAX_TITLE_LEN: usize = 500;
pub const MAX_CATEGORY_LEN: usize = 100;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Category {
    pub id: i64,
    pub name: String,
    #[serde(default)]
    pub created_at: Option<String>,
}

/// Reseña tal como la consume la UI (incluye el nombre de la categoría).
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct Review {
    pub id: i64,
    pub title: String,
    pub category_id: Option<i64>,
    pub category: Option<String>,
    pub score: Option<f64>,
    pub image_path: Option<String>,
    pub notes: Option<String>,
    pub created_at: Option<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
pub struct NewReview {
    pub title: String,
    #[serde(default, deserialize_with = "lenient_opt_id")]
    pub category_id: Option<i64>,
    #[serde(default, deserialize_with = "lenient_opt_f64")]
    pub score: Option<f64>,
    #[serde(default)]
    pub image_path: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

/// Cambios parciales. Un campo ausente no se toca; `null` lo borra.
#[derive(Debug, Clone, Default, Deserialize)]
pub struct ReviewPatch {
    #[serde(default)]
    pub title: Option<String>,
    #[serde(default, deserialize_with = "patch_id")]
    pub category_id: Option<Option<i64>>,
    #[serde(default, deserialize_with = "lenient_opt_f64")]
    pub score: Option<f64>,
    #[serde(default, deserialize_with = "patch_string")]
    pub notes: Option<Option<String>>,
    #[serde(default, deserialize_with = "patch_string")]
    pub image_path: Option<Option<String>>,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct TitleMatch {
    pub id: i64,
    pub title: String,
}

pub(crate) fn validate_title(title: &str) -> Result<String> {
    let t = title.trim();
    if t.is_empty() {
        return Err(invalid("El título es obligatorio"));
    }
    if t.chars().count() > MAX_TITLE_LEN {
        return Err(invalid("El título es demasiado largo"));
    }
    Ok(t.to_owned())
}

pub(crate) fn validate_category_name(name: &str) -> Result<String> {
    let n = name.trim();
    if n.is_empty() {
        return Err(invalid("El nombre de la categoría es obligatorio"));
    }
    if n.chars().count() > MAX_CATEGORY_LEN {
        return Err(invalid("El nombre de la categoría es demasiado largo"));
    }
    Ok(n.to_owned())
}

pub(crate) fn validate_score(score: Option<f64>) -> Result<Option<f64>> {
    match score {
        Some(s) if !s.is_finite() || !(0.0..=10.0).contains(&s) => {
            Err(invalid("La puntuación debe estar entre 0 y 10"))
        }
        other => Ok(other),
    }
}

/// Clave para comparar títulos sin distinguir mayúsculas (Unicode).
pub(crate) fn title_key(title: &str) -> String {
    title.trim().to_lowercase()
}

/// Notas vacías se guardan como NULL.
pub(crate) fn clean_notes(notes: Option<String>) -> Option<String> {
    notes.filter(|n| !n.trim().is_empty())
}

// ---- Deserializadores tolerantes: la UI a veces manda ids como texto ("3") ----

#[derive(Deserialize)]
#[serde(untagged)]
enum Loose {
    Int(i64),
    Float(f64),
    Str(String),
}

pub(crate) fn lenient_opt_id<'de, D: Deserializer<'de>>(d: D) -> std::result::Result<Option<i64>, D::Error> {
    match Option::<Loose>::deserialize(d)? {
        None => Ok(None),
        Some(Loose::Int(n)) => Ok(Some(n)),
        Some(Loose::Float(f)) if f.fract() == 0.0 && f.is_finite() => Ok(Some(f as i64)),
        Some(Loose::Str(s)) if s.trim().is_empty() => Ok(None),
        Some(Loose::Str(s)) => s
            .trim()
            .parse()
            .map(Some)
            .map_err(|_| de::Error::custom(format!("id inválido: {s}"))),
        Some(_) => Err(de::Error::custom("id inválido")),
    }
}

pub(crate) fn lenient_opt_f64<'de, D: Deserializer<'de>>(d: D) -> std::result::Result<Option<f64>, D::Error> {
    match Option::<Loose>::deserialize(d)? {
        None => Ok(None),
        Some(Loose::Int(n)) => Ok(Some(n as f64)),
        Some(Loose::Float(f)) => Ok(Some(f)),
        Some(Loose::Str(s)) if s.trim().is_empty() => Ok(None),
        Some(Loose::Str(s)) => s
            .trim()
            .parse()
            .map(Some)
            .map_err(|_| de::Error::custom(format!("número inválido: {s}"))),
    }
}

fn patch_id<'de, D: Deserializer<'de>>(d: D) -> std::result::Result<Option<Option<i64>>, D::Error> {
    lenient_opt_id(d).map(Some)
}

fn patch_string<'de, D: Deserializer<'de>>(d: D) -> std::result::Result<Option<Option<String>>, D::Error> {
    Option::<String>::deserialize(d).map(Some)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn new_review_accepts_string_category_id() {
        let r: NewReview =
            serde_json::from_str(r#"{"title":"X","category_id":"3","score":7.5}"#).unwrap();
        assert_eq!(r.category_id, Some(3));
        assert_eq!(r.score, Some(7.5));
        let r: NewReview = serde_json::from_str(r#"{"title":"X","category_id":""}"#).unwrap();
        assert_eq!(r.category_id, None);
    }

    #[test]
    fn patch_distinguishes_missing_and_null() {
        let p: ReviewPatch = serde_json::from_str(r#"{"score":"8"}"#).unwrap();
        assert_eq!(p.category_id, None);
        assert_eq!(p.score, Some(8.0));
        let p: ReviewPatch = serde_json::from_str(r#"{"category_id":null,"notes":null}"#).unwrap();
        assert_eq!(p.category_id, Some(None));
        assert_eq!(p.notes, Some(None));
        let p: ReviewPatch = serde_json::from_str(r#"{"category_id":""}"#).unwrap();
        assert_eq!(p.category_id, Some(None));
    }

    #[test]
    fn score_bounds() {
        assert!(validate_score(Some(10.0)).is_ok());
        assert!(validate_score(Some(10.5)).is_err());
        assert!(validate_score(Some(f64::NAN)).is_err());
        assert!(validate_score(None).is_ok());
    }
}
