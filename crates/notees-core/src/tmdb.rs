//! Cliente mínimo de TMDB: búsqueda de títulos y descarga de pósters.
//! Las descargas solo se permiten desde los hosts de imágenes de TMDB.

use std::sync::Arc;
use std::time::Duration;

use serde::{Deserialize, Serialize};
use url::Url;

use crate::error::{invalid, Result};
use crate::images::{sniff, MAX_IMAGE_BYTES};

const API_BASE: &str = "https://api.themoviedb.org/3";
const IMAGE_BASE: &str = "https://image.tmdb.org/t/p/w500";
const ALLOWED_IMAGE_HOSTS: &[&str] = &["image.tmdb.org"];
const MAX_TV_RESULTS: usize = 5;
const MAX_MOVIE_RESULTS: usize = 3;
const MAX_TOTAL_RESULTS: usize = 8;

/// Resultado de búsqueda en TMDB enviado al frontend.
#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct TitleSuggestion {
    pub id: String,
    pub title: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub original_title: Option<String>,
    pub year: Option<i32>,
    #[serde(rename = "type")]
    pub kind: String,
    pub poster: Option<String>,
    pub overview: Option<String>,
    pub country: Option<String>,
    #[serde(default)]
    pub genre_ids: Vec<i32>,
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
    original_title: Option<String>,
    #[serde(default)]
    release_date: Option<String>,
    #[serde(default)]
    poster_path: Option<String>,
    #[serde(default)]
    overview: Option<String>,
    #[serde(default)]
    origin_country: Vec<String>,
    #[serde(default)]
    genre_ids: Vec<i32>,
}

#[derive(Debug, Deserialize)]
struct Tv {
    id: i64,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    original_name: Option<String>,
    #[serde(default)]
    first_air_date: Option<String>,
    #[serde(default)]
    poster_path: Option<String>,
    #[serde(default)]
    overview: Option<String>,
    #[serde(default)]
    origin_country: Vec<String>,
    #[serde(default)]
    genre_ids: Vec<i32>,
}

fn year_of(date: &Option<String>) -> Option<i32> {
    date.as_deref().and_then(|d| d.get(..4)).and_then(|y| y.parse().ok())
}

fn poster_url(path: &Option<String>) -> Option<String> {
    path.as_deref().filter(|p| !p.is_empty()).map(|p| format!("{IMAGE_BASE}{p}"))
}

fn clean_original(original: Option<String>, display: &str) -> Option<String> {
    original
        .map(|s| s.trim().to_owned())
        .filter(|s| !s.is_empty() && !s.eq_ignore_ascii_case(display))
}

fn combine(movies: Vec<Movie>, shows: Vec<Tv>) -> Vec<TitleSuggestion> {
    // Priorizar series/dramas (TV) ya que es el uso principal de la app, seguido de películas.
    let shows = shows.into_iter().filter_map(|s| {
        let title = s.name.filter(|t| !t.trim().is_empty())?;
        let original_title = clean_original(s.original_name, &title);
        Some(TitleSuggestion {
            id: format!("tv-{}", s.id),
            year: year_of(&s.first_air_date),
            poster: poster_url(&s.poster_path),
            title,
            original_title,
            kind: "Serie".into(),
            overview: s.overview.filter(|o| !o.trim().is_empty()),
            country: s.origin_country.into_iter().next(),
            genre_ids: s.genre_ids,
        })
    });

    let movies = movies.into_iter().filter_map(|m| {
        let title = m.title.filter(|t| !t.trim().is_empty())?;
        let original_title = clean_original(m.original_title, &title);
        Some(TitleSuggestion {
            id: format!("movie-{}", m.id),
            year: year_of(&m.release_date),
            poster: poster_url(&m.poster_path),
            title,
            original_title,
            kind: "Película".into(),
            overview: m.overview.filter(|o| !o.trim().is_empty()),
            country: m.origin_country.into_iter().next(),
            genre_ids: m.genre_ids,
        })
    });

    let mut tv_list: Vec<TitleSuggestion> = shows.take(MAX_TV_RESULTS).collect();
    let remaining = MAX_TOTAL_RESULTS.saturating_sub(tv_list.len()).max(MAX_MOVIE_RESULTS);
    let movie_list: Vec<TitleSuggestion> = movies.take(remaining).collect();
    tv_list.extend(movie_list);
    tv_list.truncate(MAX_TOTAL_RESULTS);
    tv_list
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

/// Construye un cliente HTTP usando `webpki-roots` directamente con `rustls`.
/// Evita `rustls-platform-verifier` en Android, donde requiere inicialización JNI externa.
pub fn build_http_client_webpki() -> Result<reqwest::Client> {
    let mut roots = rustls::RootCertStore::empty();
    roots.extend(webpki_roots::TLS_SERVER_ROOTS.iter().cloned());

    let mut tls = rustls::ClientConfig::builder_with_provider(Arc::new(
        rustls::crypto::aws_lc_rs::default_provider(),
    ))
    .with_safe_default_protocol_versions()
    .map_err(|e| invalid(format!("Error configurando TLS: {e}")))?
    .with_root_certificates(roots)
    .with_no_client_auth();
    tls.alpn_protocols = vec![b"http/1.1".to_vec()];

    Ok(reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .connect_timeout(Duration::from_secs(10))
        .user_agent(concat!("Notees/", env!("CARGO_PKG_VERSION")))
        .tls_backend_preconfigured(tls)
        .build()?)
}

fn build_http_client() -> Result<reqwest::Client> {
    #[cfg(target_os = "android")]
    {
        build_http_client_webpki()
    }
    #[cfg(not(target_os = "android"))]
    {
        Ok(reqwest::Client::builder()
            .timeout(Duration::from_secs(15))
            .connect_timeout(Duration::from_secs(10))
            .user_agent(concat!("Notees/", env!("CARGO_PKG_VERSION")))
            .build()?)
    }
}

#[derive(Clone)]
pub struct TmdbClient {
    http: reqwest::Client,
    api_key: Option<String>,
}

impl TmdbClient {
    pub fn new(api_key: Option<String>) -> Result<Self> {
        let http = build_http_client()?;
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

    async fn search_lang(&self, key: &str, query: &str, language: &str) -> Result<Vec<TitleSuggestion>> {
        let params = [
            ("api_key", key),
            ("query", query),
            ("language", language),
            ("include_adult", "false"),
        ];
        let tv_url = Url::parse_with_params(&format!("{API_BASE}/search/tv"), &params)
            .map_err(|e| invalid(e.to_string()))?;
        let movie_url = Url::parse_with_params(&format!("{API_BASE}/search/movie"), &params)
            .map_err(|e| invalid(e.to_string()))?;

        let (shows, movies) = tokio::join!(
            self.get_json::<Page<Tv>>(tv_url),
            self.get_json::<Page<Movie>>(movie_url)
        );
        Ok(combine(movies?.results, shows?.results))
    }

    pub async fn search(&self, query: &str) -> Result<Vec<TitleSuggestion>> {
        self.search_with_lang(query, "es-MX").await
    }

    pub async fn search_with_lang(&self, query: &str, language: &str) -> Result<Vec<TitleSuggestion>> {
        let query = query.trim();
        if query.chars().count() < 2 {
            return Ok(Vec::new());
        }
        let key = self
            .api_key
            .as_deref()
            .ok_or_else(|| invalid("Falta configurar TMDB_API_KEY"))?;

        let primary = language.trim();
        let primary = if primary.is_empty() { "es-MX" } else { primary };
        let results = self.search_lang(key, query, primary).await?;
        if results.is_empty() && !primary.eq_ignore_ascii_case("en-US") {
            return self.search_lang(key, query, "en-US").await;
        }
        Ok(results)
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
    fn maps_tmdb_results_prioritizing_shows() {
        let movies: Page<Movie> = serde_json::from_str(
            r#"{"results":[
                {"id":1,"title":"Parasite","original_title":"기생충","release_date":"2019-05-30","poster_path":"/p.jpg","overview":"o","origin_country":["KR"],"genre_ids":[18]},
                {"id":2,"title":"","release_date":""},
                {"id":3,"title":"B"},{"id":4,"title":"C"},{"id":5,"title":"D"}
            ]}"#,
        )
        .unwrap();
        let shows: Page<Tv> = serde_json::from_str(
            r#"{"results":[{"id":9,"name":"Goblin","original_name":"도깨비","first_air_date":"2016-12-02","origin_country":["KR"],"genre_ids":[18,10765]}]}"#,
        )
        .unwrap();
        let out = combine(movies.results, shows.results);
        assert_eq!(out.len(), 5);
        assert_eq!(out[0].id, "tv-9");
        assert_eq!(out[0].kind, "Serie");
        assert_eq!(out[0].original_title.as_deref(), Some("도깨비"));
        assert_eq!(out[0].country.as_deref(), Some("KR"));
        assert_eq!(out[1].id, "movie-1");
        assert_eq!(out[1].year, Some(2019));
        assert_eq!(out[1].poster.as_deref(), Some("https://image.tmdb.org/t/p/w500/p.jpg"));
        let json = serde_json::to_value(&out[1]).unwrap();
        assert_eq!(json["type"], "Película");
    }

    #[test]
    fn builds_webpki_http_client_without_platform_verifier() {
        assert!(build_http_client_webpki().is_ok());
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
