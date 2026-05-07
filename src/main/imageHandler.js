const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

function getImagesDir(userDataPath) {
  return path.join(userDataPath, 'images');
}

function ensureImagesDir(userDataPath) {
  const dir = getImagesDir(userDataPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function saveImage(userDataPath, fileBuffer, originalName) {
  const imagesDir = ensureImagesDir(userDataPath);
  const ext = path.extname(originalName);
  const hash = crypto.randomBytes(8).toString('hex');
  const filename = `${Date.now()}_${hash}${ext}`;
  const filePath = path.join(imagesDir, filename);
  
  fs.writeFileSync(filePath, fileBuffer);
  return filename; // Retorna solo el nombre, no la ruta completa
}

function getImagePath(userDataPath, filename) {
  if (!filename) return null;
  return path.join(getImagesDir(userDataPath), filename);
}

function deleteImage(userDataPath, filename) {
  if (!filename) return;
  const filePath = getImagePath(userDataPath, filename);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
}

module.exports = {
  saveImage,
  getImagePath,
  deleteImage,
  ensureImagesDir
};
