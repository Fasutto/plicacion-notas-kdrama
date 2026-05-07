import React, { useEffect, useState } from 'react'
import { Film, Search, Filter, X } from 'lucide-react'

function getScoreClass(score) {
  if (score >= 9) return 'score-high'
  if (score >= 5) return 'score-medium'
  return 'score-low'
}

export default function RecentRatings({ reviews, categories = [], onSelectReview, initialCategoryFilter = 'all' }) {
  const [imageUrls, setImageUrls] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter)

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter)
  }, [initialCategoryFilter])

  useEffect(() => {
    async function loadImagePaths() {
      const urls = {}
      for (const review of reviews) {
        if (review.image_path) {
          if (review.image_path.startsWith('http') || review.image_path.startsWith('data:')) {
            urls[review.id] = review.image_path
          } else {
            // Check if window.api exists (Electron)
            if (window.api) {
              const res = await window.api.getImagePath(review.image_path)
              if (res.base64 && res.mimeType) {
                urls[review.id] = `data:${res.mimeType};base64,${res.base64}`
              }
            }
          }
        }
      }
      setImageUrls(urls)
    }
    loadImagePaths()
  }, [reviews])

  const filteredReviews = reviews.map(rev => {
    // Aseguramos que la reseña tenga el nombre de la categoría para el filtro
    if (!rev.category && rev.category_id && categories.length > 0) {
      const cat = categories.find(c => c.id.toString() === rev.category_id.toString());
      if (cat) return { ...rev, category: cat.name };
    }
    return rev;
  }).filter(rev => {
    const term = searchTerm.toLowerCase()
    const matchesSearch = rev.title.toLowerCase().includes(term) || 
                         (rev.notes && rev.notes.toLowerCase().includes(term))
    
    const matchesCategory = categoryFilter === 'all' || 
                           rev.category === categoryFilter || 
                           rev.category_id?.toString() === categoryFilter.toString();

    return matchesSearch && matchesCategory
  })

  if (reviews.length === 0) {
    return (
      <div className="reviews-list-container">
        <div className="reviews-list-header">
          <h2>Mis Valoraciones</h2>
        </div>
        <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
          <p className="empty-state">Aún no has calificado nada. ¡Empieza ahora!</p>
        </div>
      </div>
    )
  }

  return (
    <div className="reviews-list-container">
      <div className="reviews-list-header">
        <div className="header-titles">
          <h2>Mis Valoraciones</h2>
          <span>{filteredReviews.length} títulos encontrados</span>
        </div>
        
        <div className="filters-section-modern">
          <div className="search-bar-modern">
            <Search size={18} />
            <input 
              type="text" 
              placeholder="Buscar por título o notas..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="clear-search" onClick={() => setSearchTerm('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className="category-filter-modern">
            <Filter size={18} />
            <select 
              value={categoryFilter} 
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">Todas las categorías</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.name}>{cat.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
      
      {filteredReviews.length > 0 ? (
        <div className="reviews-list-grid">
          {filteredReviews.map(rev => (
            <div 
              key={rev.id} 
              className="review-list-card"
              onClick={() => onSelectReview && onSelectReview(rev)}
            >
              <div className={`list-card-score-floating ${getScoreClass(rev.score || 0)}`}>
                {(rev.score || 0).toFixed(1)}
              </div>

              <div className="list-card-image">
                {imageUrls[rev.id] ? (
                  <img src={imageUrls[rev.id]} alt={rev.title} />
                ) : (
                  <div className="list-no-image"><Film size={24} /></div>
                )}
              </div>
              
              <div className="list-card-info">
                <div className="list-card-top">
                  <strong className="list-card-title">{rev.title}</strong>
                </div>
                
                <div className="list-card-overview">
                  {rev.notes ? (
                    <p>{rev.notes.length > 120 ? rev.notes.substring(0, 120) + '...' : rev.notes}</p>
                  ) : (
                    <p className="no-notes-text">Sin notas personales aún.</p>
                  )}
                </div>
                
                <div className="list-card-footer">
                  {rev.category && <span className="list-card-category">{rev.category}</span>}
                  <span>Agregado el {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : 'N/A'}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="no-results-state">
          <p>No se encontraron resultados para tu búsqueda.</p>
          <button className="btn-secondary" onClick={() => { setSearchTerm(''); setCategoryFilter('all'); }}>
            Limpiar filtros
          </button>
        </div>
      )}
    </div>
  )
}
