const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getCategories: () => ipcRenderer.invoke('db/getCategories'),
  addCategory: (name) => ipcRenderer.invoke('db/addCategory', name),
  updateCategory: (id, name) => ipcRenderer.invoke('db/updateCategory', { id, name }),
  getRecentReviews: () => ipcRenderer.invoke('db/getRecentReviews'),
  addReview: (review) => ipcRenderer.invoke('db/addReview', review),
  deleteReview: (id) => ipcRenderer.invoke('db/deleteReview', id),
  findReviewByTitle: (title) => ipcRenderer.invoke('db/findReviewByTitle', title),
  saveImage: (payload) => ipcRenderer.invoke('fs/saveImage', payload),
  getImagePath: (filename) => ipcRenderer.invoke('fs/getImagePath', filename),
  downloadImageFromUrl: (url) => ipcRenderer.invoke('fs/downloadImageFromUrl', url),
  exportData: () => ipcRenderer.invoke('export/data'),
  importData: () => ipcRenderer.invoke('import/data')
});
