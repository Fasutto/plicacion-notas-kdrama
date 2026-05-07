import React, { useState, useEffect } from 'react'
import { Search, Film, List, PlusCircle, Folders, ChevronRight, Star } from 'lucide-react'

function getScoreClass(score) {
  if (score >= 9) return 'score-high'
  if (score >= 5) return 'score-medium'
  return 'score-low'
}

export default function SearchView({ categories = [], reviews = [], onSelectReview, onNavigate }) {
  const [searchTerm, setSearchTerm] = useState('')
  const [imageUrls, setImageUrls] = useState({})
  const [filteredResults, setFilteredResults] = useState({ categories: [], reviews: [] })

  useEffect(() => {
    async function loadImagePaths() {
      const urls = {}
      for (const review of reviews) {
        if (review.image_path) {
          if (review.image_path.startsWith('http') || review.image_path.startsWith('data:')) {
            urls[review.id] = review.image_path
          } else {
            const res = await window.api.getImagePath(review.image_path)
            if (res.base64 && res.mimeType) {
              urls[review.id] = `data:${res.mimeType};base64,${res.base64}`
            }
          }
        }
      }
      setImageUrls(urls)
    }
    loadImagePaths()
  }, [reviews])

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredResults({ categories: [], reviews: [] })
      return
    }

    const term = searchTerm.toLowerCase()
    const filteredCats = categories.filter(cat => 
      cat.name.toLowerCase().includes(term)
    )
    const filteredRevs = reviews.filter(rev => {
      const titleMatch = rev.title.toLowerCase().includes(term)
      const notesMatch = rev.notes && rev.notes.toLowerCase().includes(term)
      
      // Check category match (both from joined data or by looking up the ID)
      const catName = rev.category || categories.find(c => c.id.toString() === rev.category_id?.toString())?.name
      const categoryMatch = catName && catName.toLowerCase().includes(term)

      return titleMatch || notesMatch || categoryMatch
    })

    setFilteredResults({ categories: filteredCats, reviews: filteredRevs })
  }, [searchTerm, categories, reviews])

  if (searchTerm.trim()) {
    return (
      <div className="search-view">
        <div className="dashboard-search-card">
          <div className="search-icon-box"><Search size={24} /></div>
          <input 
            placeholder="¿Qué estás buscando?" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
          />
        </div>

        <div className="search-results">
          {filteredResults.categories.length > 0 && (
            <div className="search-section">
              <h3>Categorías Encontradas</h3>
              <div className="categories-grid" style={{ marginTop: '16px' }}>
                {filteredResults.categories.map(cat => (
                  <div key={cat.id} className="category-item mini-pill" onClick={() => onNavigate('categories')}>
                    {cat.name}
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredResults.reviews.length > 0 ? (
            <div className="search-section" style={{ marginTop: '40px' }}>
              <h3>Valoraciones Encontradas</h3>
              <div className="recent-grid" style={{ marginTop: '20px' }}>
                {filteredResults.reviews.map(rev => (
                  <div 
                    key={rev.id} 
                    className="review-card mini"
                    onClick={() => onSelectReview && onSelectReview(rev)}
                  >
                    <div className="review-image">
                      {imageUrls[rev.id] ? (
                        <img src={imageUrls[rev.id]} alt={rev.title} />
                      ) : (
                        <div className="no-image"><Film size={24} /></div>
                      )}
                      <div className="review-score-badge-modern">
                        {rev.score.toFixed(1)}
                      </div>
                    </div>
                    <div className="review-content">
                      <strong className="review-title">{rev.title}</strong>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : filteredResults.categories.length === 0 && (
            <div className="empty-search">
              <p>No se encontraron resultados para "{searchTerm}"</p>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-view">
      <div className="dashboard-header">
        <h1>Bienvenido a Notees</h1>
        <p>Tu biblioteca personal de historias y emociones.</p>
      </div>

      <div className="dashboard-search-card">
        <div className="search-icon-box"><Search size={24} /></div>
        <input 
          placeholder="Busca un drama, una categoría o una nota..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="modules-row-3">
        <div className="module-card-mini" onClick={() => onNavigate('reviews')}>
          <div className="module-icon-small"><List size={22} /></div>
          <div className="module-info-small">
            <h3>Mis Notas</h3>
            <span>{reviews.length} títulos</span>
          </div>
        </div>

        <div className="module-card-mini" onClick={() => onNavigate('add')}>
          <div className="module-icon-small"><PlusCircle size={22} /></div>
          <div className="module-info-small">
            <h3>Añadir</h3>
            <span>Nueva reseña</span>
          </div>
        </div>

        <div className="module-card-mini" onClick={() => onNavigate('categories')}>
          <div className="module-icon-small"><Folders size={22} /></div>
          <div className="module-info-small">
            <h3>Categorías</h3>
            <span>{categories.length} secciones</span>
          </div>
        </div>
      </div>

      <div className="dashboard-recent">
        <div className="section-header">
          <h2>Visto recientemente</h2>
          <button className="btn-text" onClick={() => onNavigate && onNavigate('reviews')}>
            Ver todo
          </button>
        </div>
        <div className="recent-grid">
          {reviews.slice(0, 4).map(rev => (
            <div 
              key={rev.id} 
              className="review-card mini"
              onClick={() => onSelectReview && onSelectReview(rev)}
            >
              <div className="review-image">
                {imageUrls[rev.id] ? (
                  <img src={imageUrls[rev.id]} alt={rev.title} />
                ) : (
                  <div className="no-image"><Film size={24} /></div>
                )}
                <div className="review-score-badge-modern">{(rev.score || 0).toFixed(1)}</div>
              </div>
              <div className="review-content">
                <strong className="review-title">{rev.title}</strong>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
