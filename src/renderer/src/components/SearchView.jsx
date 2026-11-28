import React, { useState, useEffect } from 'react'
import { Search, Film, List, PlusCircle, Folders, ChevronRight, Star, Menu } from 'lucide-react'

function getScoreClass(score) {
  if (score >= 9) return 'score-high'
  if (score >= 5) return 'score-medium'
  return 'score-low'
}

export default function SearchView({ categories = [], reviews = [], onSelectReview, onNavigate, onToggleSidebar }) {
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

    const term = searchTerm.toLowerCase().trim()
    
    // Función de coincidencia inteligente
    const matches = (text) => {
      if (!text) return false
      const lowerText = text.toLowerCase()
      // 1. Coincidencia exacta o empieza por
      if (lowerText.startsWith(term)) return true
      // 2. Alguna palabra empieza por el término
      const words = lowerText.split(/\s+/)
      return words.some(word => word.startsWith(term))
    }

    const filteredCats = categories.filter(cat => matches(cat.name))
    
    const filteredRevs = reviews.filter(rev => {
      const titleMatch = matches(rev.title)
      
      const catName = rev.category || categories.find(c => String(c.id) === String(rev.category_id))?.name
      const categoryMatch = catName && matches(catName)

      return titleMatch || categoryMatch
    })


    // Ordenar resultados: primero los que EMPIEZAN por el término
    filteredRevs.sort((a, b) => {
      const aStarts = a.title.toLowerCase().startsWith(term)
      const bStarts = b.title.toLowerCase().startsWith(term)
      if (aStarts && !bStarts) return -1
      if (!aStarts && bStarts) return 1
      return 0
    })

    setFilteredResults({ categories: filteredCats, reviews: filteredRevs })
  }, [searchTerm, categories, reviews])


  if (searchTerm.trim()) {
    return (
      <div className="search-view">
        <div className="search-bar-modern" style={{ marginBottom: '24px' }}>
          <Search size={18} />
          <input 
            type="text"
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
                      {rev.notes && (
                        <p className="review-note-snippet">
                          {rev.notes.length > 60 ? rev.notes.substring(0, 60) + '...' : rev.notes}
                        </p>
                      )}
                    </div>

                  </div>
                ))}
              </div>
            </div>
          ) : filteredResults.categories.length === 0 && (
            <div className="no-results-empty-state">
              <div className="empty-state-icon-box">
                <Search size={48} />
              </div>
              <h3>Sin resultados</h3>
              <p>No encontramos nada para "<strong>{searchTerm}</strong>". Prueba buscando un título, categoría o nota específica.</p>
              <button className="btn-clear-filters-premium" onClick={() => setSearchTerm('')}>
                Borrar búsqueda
              </button>
            </div>

          )}
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-view">
      <div className="dashboard-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button onClick={onToggleSidebar} style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}>
          <Menu size={28} />
        </button>
        <h1 style={{ color: 'var(--primary)', fontWeight: '800', margin: 0 }}>Notees</h1>
      </div>

      <div className="search-bar-modern" style={{ marginTop: '24px', marginBottom: '32px' }}>
        <Search size={18} />
        <input 
          type="text"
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
                {rev.notes && (
                  <p className="review-note-snippet">
                    {rev.notes.length > 60 ? rev.notes.substring(0, 60) + '...' : rev.notes}
                  </p>
                )}
              </div>

            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
