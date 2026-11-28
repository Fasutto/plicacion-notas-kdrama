import { db } from './db';

/**
 * Data Service Abstraction Layer
 * Handles high-capacity local storage (IndexedDB) for Mobile and fallback for Electron
 */

const isElectron = !!window.api;

const dataService = {
  // --- CATEGORIES ---
  async getCategories() {
    if (isElectron) return await window.api.getCategories();
    
    return await db.categories.toArray();
  },

  async addCategory(name) {
    if (isElectron) return await window.api.addCategory(name);
    
    const id = await db.categories.add({ 
      name, 
      created_at: new Date().toISOString() 
    });
    return { id, name };
  },

  async updateCategory(id, name) {
    if (isElectron) return await window.api.updateCategory({ id, name });
    
    await db.categories.update(Number(id), { name });
    return { success: true };
  },

  async deleteCategory(id) {
    if (isElectron) return await window.api.deleteCategory(id);
    
    const idNum = Number(id);
    await db.categories.delete(idNum);
    
    // Desvincular reviews
    await db.reviews.where('category_id').equals(id).modify({ category_id: null });
    
    return { success: true };
  },

  // --- REVIEWS ---
  async getRecentReviews() {
    if (isElectron) return await window.api.getRecentReviews();
    
    const reviews = await db.reviews.orderBy('created_at').reverse().toArray();
    const categories = await this.getCategories();
    
    // Map to add category names
    return reviews.map(r => {
      const cat = categories.find(c => String(c.id) === String(r.category_id));
      return {
        ...r,
        category: cat ? cat.name : null
      };
    });
  },

  async addReview(review) {
    if (isElectron) return await window.api.addReview(review);
    
    const id = await db.reviews.add({ 
      ...review, 
      created_at: new Date().toISOString() 
    });
    return { id };
  },

  async deleteReview(id) {
    if (isElectron) return await window.api.deleteReview(id);
    
    await db.reviews.delete(Number(id));
    return { success: true };
  },

  async updateReview(id, data) {
    if (isElectron) return await window.api.updateReview({ id, ...data });
    
    await db.reviews.update(Number(id), data);
    return { success: true };
  },


  async findReviewByTitle(title) {
    if (isElectron) return await window.api.findReviewByTitle(title);
    
    return await db.reviews
      .where('title')
      .equalsIgnoreCase(title)
      .first();
  },

  // --- IMAGES ---
  async getImagePath(filename) {
    if (isElectron) return await window.api.getImagePath(filename);
    
    if (filename && (filename.startsWith('http') || filename.startsWith('data:'))) {
      return { path: filename, base64: null, mimeType: null };
    }
    return { path: filename };
  },

  async saveImage(filename, base64) {
    if (isElectron) return await window.api.saveImage({ filename, base64 });
    
    // En IndexedDB, podemos guardar el Base64 directamente sin miedo al límite de 5MB
    return { filename: `data:image/jpeg;base64,${base64}` };
  },

  async downloadImageFromUrl(url) {
    if (isElectron) return await window.api.downloadImageFromUrl(url);
    
    return { base64: null, success: true, url };
  },

  // --- SEEDING ---
  async seedCategories() {
    if (isElectron) return;
    
    const count = await db.categories.count();
    if (count === 0) {
      const defaults = [
        'K-Drama',
        'J-Drama',
        'C-Drama',
        'Anime',
        'Película'
      ];
      for (const name of defaults) {
        await this.addCategory(name);
      }
      return true;
    }
    return false;
  }
};


export default dataService;


