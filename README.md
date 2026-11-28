# 📝 Notees - Por Fasutto

Aplicación de escritorio (Tauri 2 + Rust + React) y móvil (Capacitor) para gestionar valoraciones de K-Dramas, series, películas y animes. Incluye categorías, puntuaciones con medias estrellas (0–10), autocompletado con TMDB, tema adaptativo según el póster, Social Cards y respaldo completo en JSON.

## 🚀 Inicio rápido (Escritorio)

### Requisitos previos
- [Node.js](https://nodejs.org/) + `pnpm`
- [Rust](https://rustup.rs/) (toolchain estable MSVC en Windows)
- WebView2 (incluido en Windows 11)

### 1. Instalar dependencias

```powershell
pnpm install
```

### 2. Configurar TMDB (opcional, para autocompletado)

Copia `.env.example` como `.env` y coloca tu API key de TMDB (ver [TMDB_API_SETUP.md](./TMDB_API_SETUP.md)).

### 3. Modo desarrollo

```powershell
pnpm run dev
```

Esto inicia Vite en `http://localhost:5173` y abre la ventana nativa de Tauri con recarga en caliente.

### 4. Compilar instalador de escritorio

```powershell
pnpm run desktop:build
```

Genera instaladores NSIS y MSI en `target/release/bundle/`.

## 📱 Móvil (Android / Capacitor)

```powershell
pnpm run mobile:build
pnpm run mobile:open
```

## 📁 Estructura del proyecto

```text
notees/
├─ Cargo.toml                  # Workspace Rust
├─ crates/notees-core/         # Lógica pura en Rust (SQLite, imágenes, TMDB, backups, migración)
├─ src-tauri/                  # Capa Tauri 2 (comandos IPC, capabilities, iconos, bundle)
├─ src/renderer/               # Frontend React 18 + Vite
└─ android/                    # Proyecto Android (Capacitor)
```

## 💾 Ubicación de datos (Escritorio)

- **Windows**: `%APPDATA%\com.notees.app\`
  - Base de datos SQLite (modo WAL): `data.db`
  - Pósters e imágenes: `images/`
- **Migración automática desde Electron**: en el primer arranque, si no existe `data.db` en la ruta nueva pero sí existe en `%APPDATA%\notees\` o `%APPDATA%\valoraciones-desktop\`, se copian la base de datos y las imágenes sin modificar los archivos originales.

## 🔧 Scripts disponibles

- `pnpm run dev` — Desarrollo escritorio (Tauri + Vite)
- `pnpm run desktop:build` — Compilar binarios e instaladores de escritorio
- `pnpm run dev:renderer` — Solo servidor de desarrollo Vite
- `pnpm run build:renderer` — Compilar frontend React
- `pnpm run mobile:build` — Compilar frontend y sincronizar con Capacitor
- `pnpm run mobile:open` — Abrir proyecto Android en Android Studio
- `cargo test -p notees-core` — Ejecutar pruebas unitarias del núcleo Rust
- `cargo clippy --workspace --all-targets -- -D warnings` — Análisis estático Rust

## 🎨 Stack tecnológico

- **Frontend**: React 18, Vite, Lucide Icons, `node-vibrant`, `html-to-image`
- **Desktop**: Tauri 2 + Rust (`rusqlite`, `reqwest`, `serde`, `tauri-plugin-dialog`)
- **Móvil**: Capacitor + Dexie (IndexedDB)
