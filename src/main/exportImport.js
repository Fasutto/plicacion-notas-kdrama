const fs = require('fs');
const path = require('path');

function exportData(db, userDataPath, exportPath) {
  try {
    // Obtener todas las categorías y reseñas
    const categories = db.prepare('SELECT * FROM categories').all();
    const reviews = db.prepare('SELECT * FROM reviews').all();
    
    const data = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      categories,
      reviews
    };
    
    // Crear carpeta de export
    const exportDir = path.dirname(exportPath);
    const exportName = path.basename(exportPath, '.json');
    const exportImagesDir = path.join(exportDir, `${exportName}_images`);
    
    if (!fs.existsSync(exportImagesDir)) {
      fs.mkdirSync(exportImagesDir, { recursive: true });
    }
    
    // Copiar imágenes
    const imagesDir = path.join(userDataPath, 'images');
    reviews.forEach(review => {
      if (review.image_path) {
        const srcPath = path.join(imagesDir, review.image_path);
        const destPath = path.join(exportImagesDir, review.image_path);
        if (fs.existsSync(srcPath)) {
          fs.copyFileSync(srcPath, destPath);
        }
      }
    });
    
    // Escribir JSON
    fs.writeFileSync(exportPath, JSON.stringify(data, null, 2), 'utf-8');
    
    return { success: true, path: exportPath };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

function importData(db, userDataPath, importPath) {
  try {
    // Leer JSON
    const dataStr = fs.readFileSync(importPath, 'utf-8');
    const data = JSON.parse(dataStr);
    
    if (!data.categories || !data.reviews) {
      throw new Error('Formato de archivo inválido');
    }
    
    // Importar categorías
    const insertCat = db.prepare('INSERT OR IGNORE INTO categories (id, name, created_at) VALUES (?, ?, ?)');
    data.categories.forEach(cat => {
      insertCat.run(cat.id, cat.name, cat.created_at);
    });
    
    // Copiar imágenes e importar reseñas
    const importDir = path.dirname(importPath);
    const importName = path.basename(importPath, '.json');
    const importImagesDir = path.join(importDir, `${importName}_images`);
    const destImagesDir = path.join(userDataPath, 'images');
    
    if (!fs.existsSync(destImagesDir)) {
      fs.mkdirSync(destImagesDir, { recursive: true });
    }
    
    const insertReview = db.prepare(
      'INSERT OR IGNORE INTO reviews (id, title, category_id, score, image_path, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
    );
    
    data.reviews.forEach(review => {
      if (review.image_path && fs.existsSync(importImagesDir)) {
        const srcPath = path.join(importImagesDir, review.image_path);
        const destPath = path.join(destImagesDir, review.image_path);
        if (fs.existsSync(srcPath)) {
          fs.copyFileSync(srcPath, destPath);
        }
      }
      
      insertReview.run(
        review.id,
        review.title,
        review.category_id,
        review.score,
        review.image_path,
        review.notes,
        review.created_at
      );
    });
    
    return { success: true, imported: { categories: data.categories.length, reviews: data.reviews.length } };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

module.exports = {
  exportData,
  importData
};
