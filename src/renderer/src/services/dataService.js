import { supabase } from './supabaseClient';

/**
 * Data Service Abstraction Layer
 * Handles communication with Electron API or Cloud Fallback (Supabase)
 */

const isElectron = !!window.api;

const dataService = {
  // --- CATEGORIES ---
  async getCategories() {
    if (isElectron) return await window.api.getCategories();
    
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .order('name', { ascending: true });
    
    if (error) throw error;
    return data || [];
  },

  async addCategory(name) {
    if (isElectron) return await window.api.addCategory(name);
    
    const { data, error } = await supabase
      .from('categories')
      .insert([{ name }])
      .select()
      .single();
    
    if (error) throw error;
    return data;
  },

  async updateCategory(id, name) {
    if (isElectron) return await window.api.updateCategory({ id, name });
    
    const { error } = await supabase
      .from('categories')
      .update({ name })
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  },

  async deleteCategory(id) {
    if (isElectron) return await window.api.deleteCategory(id);
    
    const { error } = await supabase
      .from('categories')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  },

  // --- REVIEWS ---
  async getRecentReviews() {
    if (isElectron) return await window.api.getRecentReviews();
    
    const { data, error } = await supabase
      .from('reviews')
      .select(`
        *,
        categories (
          id,
          name
        )
      `)
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    // Map to match the previous structure where category was flattened or handled
    return (data || []).map(r => ({
      ...r,
      category: r.categories ? r.categories.name : null
    }));
  },

  async addReview(review) {
    if (isElectron) return await window.api.addReview(review);
    
    const { data, error } = await supabase
      .from('reviews')
      .insert([{
        title: review.title,
        score: review.score,
        notes: review.notes,
        image_path: review.image_path,
        category_id: review.category_id
      }])
      .select()
      .single();
    
    if (error) throw error;
    return { id: data.id };
  },

  async deleteReview(id) {
    if (isElectron) return await window.api.deleteReview(id);
    
    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    return { success: true };
  },

  async findReviewByTitle(title) {
    if (isElectron) return await window.api.findReviewByTitle(title);
    
    const { data, error } = await supabase
      .from('reviews')
      .select('*')
      .ilike('title', title)
      .maybeSingle();
    
    if (error) throw error;
    return data;
  },

  // --- IMAGES ---
  async getImagePath(filename) {
    if (isElectron) return await window.api.getImagePath(filename);
    
    // In cloud version, we usually use the URL directly from Supabase Storage or TMDB
    if (filename && (filename.startsWith('http') || filename.startsWith('data:'))) {
      return { path: filename, base64: null, mimeType: null };
    }
    return { path: filename };
  },

  async saveImage(filename, base64) {
    if (isElectron) return await window.api.saveImage({ filename, base64 });
    
    // For now, in web without storage setup, we could return base64
    // or eventually use Supabase Storage. Let's stick to returning the data URL for now
    // or just the base64 if it's what the app expects.
    return { filename: `data:image/jpeg;base64,${base64}` };
  },

  async downloadImageFromUrl(url) {
    if (isElectron) return await window.api.downloadImageFromUrl(url);
    
    // Web fallback: return the URL itself
    return { base64: null, success: true, url };
  }
};

export default dataService;
