const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const isDev = require('electron-is-dev');
const initSqlJs = require('sql.js');
const https = require('https');
const http = require('http');
const imageHandler = require('../main/imageHandler');
const { exportData, importData } = require('../main/exportImport');

const userDataPath = app ? app.getPath('userData') : path.join(__dirname, '../../userData');
const dbPath = path.join(userDataPath, 'data.db');

let db;
let SQL;

async function ensureUserData() {
  try {
    fs.mkdirSync(userDataPath, { recursive: true });
    fs.mkdirSync(path.join(userDataPath, 'images'), { recursive: true });
  } catch (e) {
    console.error('Error creating userData dirs', e);
  }
}

async function initDb() {
  await ensureUserData();
  
  // Inicializar sql.js
  SQL = await initSqlJs();
  
  // Cargar o crear base de datos
  let buffer;
  if (fs.existsSync(dbPath)) {
    buffer = fs.readFileSync(dbPath);
    db = new SQL.Database(buffer);
  } else {
    db = new SQL.Database();
  }
  
  // Crear tablas
  db.run(`CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category_id INTEGER,
    score REAL,
    image_path TEXT,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(category_id) REFERENCES categories(id)
  )`);
  
  // Guardar cambios
  saveDb();
}

function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1000,
    height: 700,
    title: 'Notees',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  win.setMenuBarVisibility(false);

  if (isDev) {
    win.loadURL('http://localhost:5173');
    // DevTools deshabilitado por defecto - presionar F12 para abrir
  } else {
    win.loadFile(path.join(__dirname, '../../src/renderer/dist/index.html'));
  }
}

app.on('ready', async () => {
  await initDb();
  createWindow();
});

app.on('window-all-closed', () => {
  saveDb();
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  saveDb();
});

// IPC handlers
ipcMain.handle('db/getCategories', async () => {
  const stmt = db.prepare('SELECT id, name, created_at FROM categories ORDER BY name');
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
});

ipcMain.handle('db/addCategory', async (event, name) => {
  db.run('INSERT INTO categories (name) VALUES (?)', [name]);
  saveDb();
  const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
  return { id, name };
});

ipcMain.handle('db/updateCategory', async (event, { id, name }) => {
  db.run('UPDATE categories SET name = ? WHERE id = ?', [name, id]);
  saveDb();
  return { success: true };
});

ipcMain.handle('db/deleteCategory', async (event, id) => {
  // Primero desvincular las reviews de esta categoría
  db.run('UPDATE reviews SET category_id = NULL WHERE category_id = ?', [id]);
  // Luego eliminar la categoría
  db.run('DELETE FROM categories WHERE id = ?', [id]);
  saveDb();
  return { success: true };
});

ipcMain.handle('db/getRecentReviews', async () => {
  const stmt = db.prepare(`SELECT r.id, r.title, r.score, r.image_path, r.notes, r.created_at, c.name as category
    FROM reviews r LEFT JOIN categories c ON r.category_id = c.id
    ORDER BY r.created_at DESC LIMIT 20`);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
});

ipcMain.handle('db/addReview', async (event, review) => {
  db.run(
    'INSERT INTO reviews (title, category_id, score, image_path, notes) VALUES (?,?,?,?,?)',
    [review.title, review.category_id || null, review.score, review.image_path || null, review.notes || null]
  );
  saveDb();
  const id = db.exec('SELECT last_insert_rowid() as id')[0].values[0][0];
  return { id };
});

ipcMain.handle('db/deleteReview', async (event, id) => {
  // Obtener la imagen antes de eliminar para poder borrarla
  const stmt = db.prepare('SELECT image_path FROM reviews WHERE id = ?');
  stmt.bind([id]);
  let imagePath = null;
  if (stmt.step()) {
    const row = stmt.getAsObject();
    imagePath = row.image_path;
  }
  stmt.free();
  
  // Eliminar la review
  db.run('DELETE FROM reviews WHERE id = ?', [id]);
  saveDb();
  
  // Eliminar la imagen si existe
  if (imagePath) {
    imageHandler.deleteImage(userDataPath, imagePath);
  }
  
  return { success: true };
});

ipcMain.handle('db/findReviewByTitle', async (event, title) => {
  const stmt = db.prepare('SELECT id, title FROM reviews WHERE LOWER(title) = LOWER(?)');
  stmt.bind([title]);
  let result = null;
  if (stmt.step()) {
    result = stmt.getAsObject();
  }
  stmt.free();
  return result;
});

ipcMain.handle('fs/saveImage', async (event, { filename, base64 }) => {
  const buffer = Buffer.from(base64, 'base64');
  const savedFilename = imageHandler.saveImage(userDataPath, buffer, filename);
  return { filename: savedFilename };
});

ipcMain.handle('fs/getImagePath', async (event, filename) => {
  const fullPath = imageHandler.getImagePath(userDataPath, filename);
  // Leer la imagen y devolverla como base64 para evitar problemas de CORS/file://
  if (fullPath && fs.existsSync(fullPath)) {
    const buffer = fs.readFileSync(fullPath);
    const base64 = buffer.toString('base64');
    const ext = path.extname(filename).toLowerCase();
    let mimeType = 'image/jpeg';
    if (ext === '.png') mimeType = 'image/png';
    else if (ext === '.gif') mimeType = 'image/gif';
    else if (ext === '.webp') mimeType = 'image/webp';
    return { path: fullPath, base64, mimeType };
  }
  return { path: fullPath };
});

ipcMain.handle('fs/downloadImageFromUrl', async (event, url) => {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http;
    
    protocol.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Error al descargar: ${response.statusCode}`));
        return;
      }
      
      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => {
        const buffer = Buffer.concat(chunks);
        const base64 = buffer.toString('base64');
        resolve({ base64, success: true });
      });
    }).on('error', (error) => {
      reject(new Error('No se pudo descargar la imagen: ' + error.message));
    });
  });
});

ipcMain.handle('export/data', async () => {
  const result = await dialog.showSaveDialog({
    title: 'Exportar datos',
    defaultPath: 'valoraciones-backup.json',
    filters: [{ name: 'JSON', extensions: ['json'] }]
  });
  
  if (result.canceled) {
    return { success: false, canceled: true };
  }
  
  // Crear objeto db adaptado para exportData
  const dbAdapter = {
    prepare: (sql) => ({
      all: () => {
        const stmt = db.prepare(sql);
        const rows = [];
        while (stmt.step()) {
          rows.push(stmt.getAsObject());
        }
        stmt.free();
        return rows;
      }
    })
  };
  
  return exportData(dbAdapter, userDataPath, result.filePath);
});

ipcMain.handle('import/data', async () => {
  const result = await dialog.showOpenDialog({
    title: 'Importar datos',
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile']
  });
  
  if (result.canceled) {
    return { success: false, canceled: true };
  }
  
  // Crear objeto db adaptado para importData
  const dbAdapter = {
    prepare: (sql) => ({
      run: (...params) => {
        db.run(sql, params);
        saveDb();
      }
    })
  };
  
  return importData(dbAdapter, userDataPath, result.filePaths[0]);
});
