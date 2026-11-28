import { invoke, convertFileSrc, isTauri } from '@tauri-apps/api/core';

function unwrapError(err) {
  if (err instanceof Error) return err;
  if (err && typeof err === 'object' && 'message' in err) {
    const e = new Error(err.message);
    if ('code' in err) e.code = err.code;
    return e;
  }
  return new Error(String(err));
}

async function call(command, args) {
  try {
    return await invoke(command, args);
  } catch (err) {
    throw unwrapError(err);
  }
}

const tauriBackend = {
  isAvailable: isTauri,

  // --- CATEGORÍAS ---
  getCategories() {
    return call('get_categories');
  },

  addCategory(name) {
    return call('add_category', { name });
  },

  updateCategory(id, name) {
    return call('update_category', { id: Number(id), name });
  },

  deleteCategory(id) {
    return call('delete_category', { id: Number(id) });
  },

  // --- RESEÑAS ---
  getRecentReviews() {
    return call('get_recent_reviews');
  },

  addReview(review) {
    return call('add_review', { review });
  },

  updateReview(id, data) {
    return call('update_review', { id: Number(id), data });
  },

  deleteReview(id) {
    return call('delete_review', { id: Number(id) });
  },

  findReviewByTitle(title) {
    return call('find_review_by_title', { title });
  },

  // --- IMÁGENES ---
  async getImagePath(filename) {
    if (!filename) return { path: null, base64: null, mimeType: null };
    if (filename.startsWith('http') || filename.startsWith('data:')) {
      return { path: filename, base64: null, mimeType: null };
    }
    const res = await call('get_image_path', { filename });
    if (res && res.path) {
      return {
        path: convertFileSrc(res.path),
        rawPath: res.path,
        base64: null,
        mimeType: null,
      };
    }
    return { path: null, base64: null, mimeType: null };
  },

  readImageBase64(filename) {
    return call('read_image_base64', { filename });
  },

  saveImage(_filename, base64) {
    return call('save_image', { base64 });
  },

  downloadImageFromUrl(url) {
    return call('download_image_from_url', { url });
  },

  // --- TMDB ---
  searchTmdb(query, language) {
    return call('search_tmdb', { query, language });
  },

  // --- BACKUP Y SOCIAL CARD ---
  exportData() {
    return call('export_data');
  },

  importData() {
    return call('import_data');
  },

  exportEmbeddedBackup() {
    return call('export_embedded_backup');
  },

  saveSocialCard(filename, dataUrl) {
    return call('save_social_card', { filename, dataUrl });
  },
};

export default tauriBackend;
