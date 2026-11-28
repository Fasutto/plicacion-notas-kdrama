//! Cliente mínimo de TMDB: búsqueda de títulos y descarga de pósters.
//! Las descargas solo se permiten desde los hosts de imágenes de TMDB.

use std::time::Duration;

use serde::{Deserialize, Serialize};
use url::Url;

use crate::error::{invalid, Result};
use crate::images::{sniff, MAX_IMAGE_BYTES};

const API_BASE: &str = "https://api.themoviedb.org/3";
const IMAGE_BASE: &str = "https://image.tmdb.org/t/p/w500";
const ALLOWED_IMAGE_HOSTS: &[&str] = &["image.tmdb.org"];
const RESULTS_PER_KIND: usize = 3;

/// Misma forma que esperaba `TitleAutocomplete.jsx`.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct TitleSuggestion {
    pub id: String,
    pub title: String,
    pub year: Option<i32>,
    #[serde(rename = "type")]
    pub kind: String,
    pub poster: Option<String>,
    pub overview: Option<String>,
    pub country: Option<String>,
}

#[derive(Debug, Deserialize)]
struct Page<T> {
    #[serde(default = "Vec::new")]
    results: Vec<T>,
}

#[derive(Debug, Deserialize)]
struct Movie {
    id: i64,
    #[serde(default)]
    title: Option<String>,
    #[serde(default)]
    release_date: Option<String>,
    #[serde(default)]
    poster_path: Option<String>,
    #[serde(default)]
    overview: Option<String>,
    #[serde(default)]
    origin_country: Vec<String>,
}

#[derive(Debug, Deserialize)]
struct Tv {
    id: i64,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    first_air_date: Option<String>,
    #[serde(default)]
    poster_path: Option<String>,
    #[serde(default)]
    overview: Option<String>,
    #[serde(default)]
    origin_country: Vec<String>,
}

fn year_of(date: &Option<String>) -> Option<i32> {
    date.as_deref().and_then(|d| d.get(..4)).and_then(|y| y.parse().ok())
}

fn poster_url(path: &Option<String>) -> Option<String> {
    path.as_deref().filter(|p| !p.is_empty()).map(|p| format!("{IMAGE_BASE}{p}"))
}

fn combine(movies: Vec<Movie>, shows: Vec<Tv>) -> Vec<TitleSuggestion> {
    let movies = movies.into_iter().filter_map(|m| {
        Some(TitleSuggestion {
            id: format!("movie-{}", m.id),
            year: year_of(&m.release_date),
            poster: poster_url(&m.poster_path),
            title: m.title.filter(|t| !t.is_empty())?,
            kind: "Película".into(),
            overview: m.overview,
            country: m.origin_country.into_iter().next(),
        })
    });
    let shows = shows.into_iter().filter_map(|s| {
        Some(TitleSuggestion {
            id: format!("tv-{}", s.id),
            year: year_of(&s.first_air_date),
            poster: poster_url(&s.poster_path),
            title: s.name.filter(|t| !t.is_empty())?,
            kind: "Serie".into(),
            overview: s.overview,
            country: s.origin_country.into_iter().next(),
        })
    });
    movies.take(RESULTS_PER_KIND).chain(shows.take(RESULTS_PER_KIND)).collect()
}

/// Valida que la URL sea https y apunte a un host de imágenes permitido.
pub fn validate_image_url(raw: &str) -> Result<Url> {
    let url = Url::parse(raw).map_err(|_| invalid("URL de imagen inválida"))?;
    let host_ok = url.host_str().is_some_and(|h| ALLOWED_IMAGE_HOSTS.contains(&h));
    if url.scheme() != "https" || !host_ok {
        return Err(invalid("Solo se permiten imágenes de TMDB"));
    }
    Ok(url)
}

#[derive(Clone)]
pub struct TmdbClient {
    http: reqwest::Client,
    api_key: Option<String>,
}

impl TmdbClient {
    pub fn new(api_key: Option<String>) -> Result<Self> {
        let http = reqwest::Client::builder()
            .timeout(Duration::from_secs(15))
            .connect_timeout(Duration::from_secs(10))
            .user_agent(concat!("Notees/", env!("CARGO_PKG_VERSION")))
            .build()?;
        let api_key = api_key.map(|k| k.trim().to_owned()).filter(|k| !k.is_empty());
        Ok(Self { http, api_key })
    }

    pub fn has_api_key(&self) -> bool {
        self.api_key.is_some()
    }

    async fn get_json<T: for<'de> Deserialize<'de>>(&self, url: Url) -> Result<T> {
        let resp = self.http.get(url).send().await?.error_for_status()?;
        let bytes = resp.bytes().await?;
        Ok(serde_json::from_slice(&bytes)?)
    }

    pub async fn search(&self, query: &str) -> Result<Vec<TitleSuggestion>> {
        let query = query.trim();
        if query.chars().count() < 2 {
            return Ok(Vec::new());
        }
        let key = self
            .api_key
            .as_deref()
            .ok_or_else(|| invalid("Falta configurar TMDB_API_KEY"))?;
        let params = [("api_key", key), ("query", query), ("language", "es")];
        let movie_url = Url::parse_with_params(&format!("{API_BASE}/search/movie"), &params)
            .map_err(|e| invalid(e.to_string()))?;
        let tv_url = Url::parse_with_params(&format!("{API_BASE}/search/tv"), &params)
            .map_err(|e| invalid(e.to_string()))?;

        let (movies, shows) = tokio::join!(
            self.get_json::<Page<Movie>>(movie_url),
            self.get_json::<Page<Tv>>(tv_url)
        );
        Ok(combine(movies?.results, shows?.results))
    }

    pub async fn download_image(&self, raw_url: &str) -> Result<Vec<u8>> {
        let url = validate_image_url(raw_url)?;
        let mut resp = self.http.get(url).send().await?.error_for_status()?;
        if resp.content_length().is_some_and(|n| n as usize > MAX_IMAGE_BYTES) {
            return Err(invalid("La imagen supera el tamaño máximo (15 MB)"));
        }
        let mut bytes = Vec::new();
        while let Some(chunk) = resp.chunk().await? {
            bytes.extend_from_slice(&chunk);
            if bytes.len() > MAX_IMAGE_BYTES {
                return Err(invalid("La imagen supera el tamaño máximo (15 MB)"));
            }
        }
        if sniff(&bytes).is_none() {
            return Err(invalid("La URL no devolvió una imagen válida"));
        }
        Ok(bytes)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn maps_tmdb_results_like_the_old_frontend() {
        let movies: Page<Movie> = serde_json::from_str(
            r#"{"results":[
                {"id":1,"title":"Parasite","release_date":"2019-05-30","poster_path":"/p.jpg","overview":"o","origin_country":["KR"]},
                {"id":2,"title":"","release_date":""},
                {"id":3,"title":"B"},{"id":4,"title":"C"},{"id":5,"title":"D"}
            ]}"#,
        )
        .unwrap();
        let shows: Page<Tv> =
            serde_json::from_str(r#"{"results":[{"id":9,"name":"Goblin","first_air_date":"2016-12-02"}]}"#).unwrap();
        let out = combine(movies.results, shows.results);
        assert_eq!(out.len(), 4);
        assert_eq!(out[0].id, "movie-1");
        assert_eq!(out[0].year, Some(2019));
        assert_eq!(out[0].poster.as_deref(), Some("https://image.tmdb.org/t/p/w500/p.jpg"));
        assert_eq!(out[0].country.as_deref(), Some("KR"));
        assert_eq!(out[3].kind, "Serie");
        assert_eq!(out[3].poster, None);
        let json = serde_json::to_value(&out[0]).unwrap();
        assert_eq!(json["type"], "Película");
    }

    #[test]
    fn only_tmdb_image_hosts_are_allowed() {
        assert!(validate_image_url("https://image.tmdb.org/t/p/w500/x.jpg").is_ok());
        for bad in [
            "http://image.tmdb.org/x.jpg",
            "https://evil.com/x.jpg",
            "https://image.tmdb.org.evil.com/x.jpg",
            "file:///C:/Windows/win.ini",
            "http://localhost:8080/",
            "nonsense",
        ] {
            assert!(validate_image_url(bad).is_err(), "{bad}");
        }
    }

    #[tokio::test]
    async fn search_without_key_fails_clearly_and_short_queries_are_empty() {
        let c = TmdbClient::new(None).unwrap();
        assert!(c.search("a").await.unwrap().is_empty());
        assert!(c.search("Goblin").await.is_err());
    }
}
