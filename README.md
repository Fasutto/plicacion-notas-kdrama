# 📝 Notees - Por Fasutto

Aplicación de escritorio moderna (Electron + React) para gestionar valoraciones de series, películas, animes y más. Incluye sistema de categorías, puntuaciones con estrellas (incrementos de 0.5), almacenamiento de imágenes y funcionalidad de export/import.

## 🚀 Inicio rápido

### 1. Instalar dependencias

```powershell
npm install
```

### 2. Modo desarrollo

Ejecuta el siguiente comando para iniciar la aplicación en modo desarrollo (Vite + Electron):

```powershell
npm run dev
```

Esto abrirá automáticamente:
- Vite dev server en `http://localhost:5173`
- Ventana de Electron cargando el frontend
- DevTools para depuración

### 3. Build (empaquetado)

Para compilar la aplicación:

```powershell
npm run build:renderer
```

## ✨ Características

- ✅ **Gestión de categorías**: Crea y organiza tus contenidos por tipo (Drama, Anime, Película, etc.)
- ✅ **Reseñas completas**: Título, imagen, puntuación (0-10 con medias estrellas), categoría y notas
- ✅ **Almacenamiento local**: Base de datos SQLite + imágenes almacenadas en userData
- ✅ **Export/Import**: Respaldo completo de datos en formato JSON
- ✅ **UI moderna**: Diseño limpio con animaciones y transiciones suaves
- ✅ **Componente de estrellas**: Puntuaciones visuales con soporte para medias estrellas

## 📁 Estructura del proyecto

```
src/
├── electron/
│   ├── main.js         # Proceso principal de Electron
│   └── preload.js      # Bridge seguro (IPC)
├── main/
│   ├── db.js           # Módulo de base de datos SQLite
│   ├── imageHandler.js # Gestión de imágenes
│   └── exportImport.js # Export/import de datos
└── renderer/
    └── src/
        ├── components/ # Componentes React
        ├── App.jsx     # Componente principal
        ├── main.jsx    # Entry point
        └── index.css   # Estilos globales
```

## 💾 Ubicación de datos

- **Windows**: `C:\Users\{Usuario}\AppData\Roaming\valoraciones-desktop`
- Base de datos: `userData/data.db`
- Imágenes: `userData/images/`

## 🔧 Scripts disponibles

- `npm run dev` - Modo desarrollo (Vite + Electron)
- `npm run dev:renderer` - Solo Vite dev server
- `npm start` - Ejecutar Electron
- `npm run build:renderer` - Compilar frontend

## 📊 Esquema de base de datos

**categories:**
- `id` (INTEGER PRIMARY KEY)
- `name` (TEXT)
- `created_at` (TEXT)

**reviews:**
- `id` (INTEGER PRIMARY KEY)
- `title` (TEXT)
- `category_id` (INTEGER)
- `score` (REAL, 0-10)
- `image_path` (TEXT)
- `notes` (TEXT)
- `created_at` (TEXT)

## 🎨 Stack tecnológico

- **Frontend**: React 18 + Vite
- **Desktop**: Electron 25
- **Base de datos**: SQLite (better-sqlite3)
- **Estilos**: CSS moderno con variables y animaciones
- **IPC**: Context Bridge para comunicación segura

## 🚧 Próximas funcionalidades

- 🔍 Búsqueda y filtros avanzados
- 📈 Estadísticas y gráficas
- 🌙 Modo oscuro/claro
- 🔄 Auto-actualización
- ☁️ Sincronización en la nube (opcional)

## 📝 Notas

- Esta es la versión inicial (MVP)
- Las imágenes se almacenan localmente para funcionamiento offline
- El formato de export incluye un archivo JSON + carpeta con las imágenes

---

Desarrollado con ❤️ para gestionar tus valoraciones de entretenimiento
