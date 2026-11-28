import { db } from './db';
import tauriBackend from './backend/tauri';

/**
 * Capa de acceso a datos.
 * - Escritorio (Tauri): delega todo al núcleo Rust vía IPC.
 * - Móvil / Web (Capacitor / navegador): usa IndexedDB (Dexie).
 */

const isTauriApp = () => tauriBackend.isAvailable();

export function isLocalFilename(imagePath) {
  return Boolean(
    imagePath &&
      !imagePath.startsWith('http://') &&
      !imagePath.startsWith('https://') &&
      !imagePath.startsWith('data:') &&
      !imagePath.startsWith('asset:')
  );
}

const dataService = {
  isTauri: isTauriApp,

  // --- CATEGORIES ---
  async getCategories() {
    if (isTauriApp()) return await tauriBackend.getCategories();
    return await db.categories.toArray();
  },

  async addCategory(name) {
    if (isTauriApp()) return await tauriBackend.addCategory(name);
    const id = await db.categories.add({
      name,
      created_at: new Date().toISOString(),
    });
    return { id, name };
  },

  async updateCategory(id, name) {
    if (isTauriApp()) return await tauriBackend.updateCategory(id, name);
    await db.categories.update(Number(id), { name });
    return { success: true };
  },

  async deleteCategory(id) {
    if (isTauriApp()) return await tauriBackend.deleteCategory(id);
    const idNum = Number(id);
    await db.categories.delete(idNum);
    await db.reviews.where('category_id').equals(id).modify({ category_id: null });
    return { success: true };
  },

  // --- REVIEWS ---
  async getRecentReviews() {
    if (isTauriApp()) return await tauriBackend.getRecentReviews();

    const reviews = await db.reviews.orderBy('created_at').reverse().toArray();
    const categories = await this.getCategories();

    return reviews.map((r) => {
      const cat = categories.find((c) => String(c.id) === String(r.category_id));
      return {
        ...r,
        category: cat ? cat.name : null,
      };
    });
  },

  async addReview(review) {
    if (isTauriApp()) {
      const res = await tauriBackend.addReview(review);
      // En Android, guardar también una copia pública en Documentos/Notees/ que sobrevive desinstalaciones
      if (window.NoteesAndroid?.savePublicBackup) {
        tauriBackend
          .exportEmbeddedBackup()
          .then((json) => {
            if (json) {
              window.NoteesAndroid.savePublicBackup('notees-auto-backup.json', json);
            }
          })
          .catch(() => {
            // El respaldo automático no bloquea el guardado de la reseña
          });
      }
      return res;
    }

    const id = await db.reviews.add({
      ...review,
      created_at: new Date().toISOString(),
    });
    return { id };
  },

  async deleteReview(id) {
    if (isTauriApp()) return await tauriBackend.deleteReview(id);

    await db.reviews.delete(Number(id));
    return { success: true };
  },

  async updateReview(id, data) {
    if (isTauriApp()) return await tauriBackend.updateReview(id, data);

    await db.reviews.update(Number(id), data);
    return { success: true };
  },

  async findReviewByTitle(title) {
    if (isTauriApp()) return await tauriBackend.findReviewByTitle(title);

    return await db.reviews.where('title').equalsIgnoreCase(title).first();
  },

  // --- IMAGES ---
  async getImagePath(filename) {
    if (isTauriApp()) return await tauriBackend.getImagePath(filename);

    if (filename && (filename.startsWith('http') || filename.startsWith('data:'))) {
      return { path: filename, base64: null, mimeType: null };
    }
    return { path: filename, base64: null, mimeType: null };
  },

  async resolveImageUrl(imagePath) {
    if (!imagePath) return null;
    if (imagePath.startsWith('http') || imagePath.startsWith('data:')) {
      return imagePath;
    }
    try {
      const res = await this.getImagePath(imagePath);
      if (res?.base64 && res?.mimeType) {
        return `data:${res.mimeType};base64,${res.base64}`;
      }
      return res?.path || null;
    } catch {
      return null;
    }
  },

  async readImageBase64(filename) {
    if (isTauriApp()) return await tauriBackend.readImageBase64(filename);
    return null;
  },

  async saveImage(filename, base64) {
    if (isTauriApp()) return await tauriBackend.saveImage(filename, base64);

    // En IndexedDB guardamos el Data URL directamente
    return { filename: `data:image/jpeg;base64,${base64}` };
  },

  async downloadImageFromUrl(url) {
    if (isTauriApp()) return await tauriBackend.downloadImageFromUrl(url);

    return { base64: null, success: true, url };
  },

  // --- TMDB ---
  async searchTmdb(query, language) {
    if (isTauriApp()) return await tauriBackend.searchTmdb(query, language);
    return null;
  },

  // --- EXPORT / IMPORT / SOCIAL CARD ---
  async exportData() {
    if (isTauriApp()) return await tauriBackend.exportData();

    // Fallback JSON para web/móvil (formato v1.0 compatible con el importador de Rust)
    const categories = await db.categories.toArray();
    const reviews = await db.reviews.toArray();
    const payload = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      categories,
      reviews,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'valoraciones-backup.json';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return { success: true };
  },

  async importData() {
    if (isTauriApp()) return await tauriBackend.importData();
    return { success: false, error: 'Importar backup solo está disponible en escritorio.' };
  },

  async saveSocialCard(filename, dataUrl) {
    if (isTauriApp()) return await tauriBackend.saveSocialCard(filename, dataUrl);
    return null;
  },

  // --- SEEDING ---
  async seedCategories() {
    // En Tauri, Rust siembra las categorías por defecto al crear la BD.
    if (isTauriApp()) return false;

    const count = await db.categories.count();
    if (count === 0) {
      const defaults = ['K-Drama', 'J-Drama', 'C-Drama', 'Anime', 'Película'];
      for (const name of defaults) {
        await this.addCategory(name);
      }
      return true;
    }
    return false;
  },
};

export default dataService;
