# 🔑 Configurar TMDb API para Autocompletado

Para habilitar el autocompletado de títulos y descarga de pósters al agregar reseñas, necesitas una API key gratuita de The Movie Database (TMDb).

## Pasos para obtener tu API Key

1. **Crear cuenta en TMDb** en [https://www.themoviedb.org/signup](https://www.themoviedb.org/signup).
2. **Solicitar API Key (v3 auth)** en [https://www.themoviedb.org/settings/api](https://www.themoviedb.org/settings/api) eligiendo "Developer" para uso personal.
3. **Configurar el archivo `.env`** en la raíz del proyecto (puedes copiar `.env.example`):

```env
# Usada por el backend Rust (Tauri) en escritorio:
TMDB_API_KEY=tu_api_key_real

# Usada por la versión web / móvil (Vite):
VITE_TMDB_API_KEY=tu_api_key_real
```

> El archivo `.env` está en `.gitignore` y nunca se sube al repositorio. En escritorio (Tauri), las peticiones a TMDB salen desde Rust para no exponer la clave en el bundle JavaScript.
