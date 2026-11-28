import Dexie from 'dexie';

export const db = new Dexie('NoteesDB');

db.version(1).stores({
  categories: '++id, name, created_at',
  reviews: '++id, title, category_id, score, created_at' 
});

// reviews schema: id, title, category_id, score, notes, image_path, created_at
