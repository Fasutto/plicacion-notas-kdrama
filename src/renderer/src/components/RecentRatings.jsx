import React, { useEffect, useState, useRef } from 'react'
import { Film, Search, Filter, X, ChevronDown, Share2, Menu } from 'lucide-react'
import SocialCardModal from './SocialCardModal'

function getScoreClass(score) {
  if (score >= 9) return 'score-high'
  if (score >= 5) return 'score-medium'
  return 'score-low'
}

export default function RecentRatings({ reviews, categories = [], onSelectReview, initialCategoryFilter = 'all', onNavigate, onToggleSidebar }) {
  const [imageUrls, setImageUrls] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter)
  const [visibleCount, setVisibleCount] = useState(15)
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false)
  const [shareReview, setShareReview] = useState(null)
  
  const loaderRef = useRef(null)

  useEffect(() => {
    setVisibleCount(15)
  }, [searchTerm, categoryFilter])

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter)
  }, [initialCategoryFilter])

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const first = entries[0]
      if (first.isIntersecting) {
        setVisibleCount(prev => prev + 15)
      }
    }, { threshold: 0.1 })

    if (loaderRef.current) {
      observer.observe(loaderRef.current)
    }

    return () => {
      if (loaderRef.current) observer.unobserve(loaderRef.current)
    }
  }, [loaderRef])

  useEffect(() => {
    async function loadImagePaths() {
      const urls = {}
      for (const review of reviews) {
        if (review.image_path) {
          if (review.image_path.startsWith('http') || review.image_path.startsWith('data:')) {
            urls[review.id] = review.image_path
          } else {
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

  const term = searchTerm.toLowerCase().trim()
  
  const matches = (text) => {
    if (!text) return false
    const lowerText = text.toLowerCase()
    if (lowerText.startsWith(term)) return true
    const words = lowerText.split(/\s+/)
    return words.some(word => word.startsWith(term))
  }

  const filteredReviews = reviews.map(rev => {
    if (!rev.category && rev.category_id && categories.length > 0) {
      const cat = categories.find(c => String(c.id) === String(rev.category_id));
      if (cat) return { ...rev, category: cat.name };
    }
    return rev;
  }).filter(rev => {
    const matchesSearch = !term || matches(rev.title) || (rev.category && matches(rev.category))
    
    const matchesCategory = categoryFilter === 'all' || 
                           rev.category === categoryFilter || 
                           rev.category_id?.toString() === categoryFilter.toString();

    return matchesSearch && matchesCategory

  }).sort((a, b) => {
    if (term) {
      const aStarts = a.title.toLowerCase().startsWith(term)
      const bStarts = b.title.toLowerCase().startsWith(term)
      if (aStarts && !bStarts) return -1
      if (!aStarts && bStarts) return 1
    }
    return new Date(b.created_at) - new Date(a.created_at)
  })

  const displayedReviews = filteredReviews.slice(0, visibleCount)

  if (!reviews || reviews.length === 0) {
    return (
      <div className="reviews-list-container">
        <div className="reviews-list-header">
          <h2>Mis Notas</h2>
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
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button onClick={onToggleSidebar} style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}>
                <Menu size={28} />
              </button>
              <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                Mis Notas
                <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>{filteredReviews.length} títulos</span>
              </h2>
            </div>
            <button className="btn-primary" style={{ padding: '8px 16px', borderRadius: '12px', fontSize: '0.9rem', fontWeight: '600' }} onClick={() => onNavigate && onNavigate('add')}>
              + Añadir
            </button>
          </div>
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

          <div className="category-filter-modern" onClick={() => setIsFilterModalOpen(true)}>
            <Filter size={18} />
            <span className="filter-label">
              {categoryFilter === 'all' ? 'Categorías' : categoryFilter}
            </span>
            <ChevronDown size={16} className="filter-chevron" />
          </div>
        </div>
      </div>

      {/* Premium Filter Modal */}
      {isFilterModalOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsFilterModalOpen(false)}>
          <div className="premium-select-modal" onClick={e => e.stopPropagation()}>
            <div className="select-modal-header">
              <h3>Filtrar por Categoría</h3>
              <button className="btn-close-modal" onClick={() => setIsFilterModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="select-modal-options">
              <div 
                className={`select-option-item ${categoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => { setCategoryFilter('all'); setIsFilterModalOpen(false); }}
              >
                Todas las categorías
              </div>
              {categories.map(cat => (
                <div 
                  key={cat.id} 
                  className={`select-option-item ${categoryFilter === cat.name ? 'active' : ''}`}
                  onClick={() => { setCategoryFilter(cat.name); setIsFilterModalOpen(false); }}
                >
                  {cat.name}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}


      
      {displayedReviews.length > 0 ? (
        <>
          <div className="reviews-list-grid">
            {displayedReviews.map(rev => (
              <div 
                key={rev.id} 
                className="review-list-card"
                onClick={() => onSelectReview && onSelectReview(rev)}
              >
                <div className={`list-card-score-floating ${getScoreClass(rev.score || 0)}`}>
                  {(rev.score || 0).toFixed(1)}
                </div>

                <button 
                  className="list-card-share-floating"
                  title="Compartir Ficha"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShareReview(rev);
                  }}
                >
                  <Share2 size={16} />
                </button>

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

          {visibleCount < filteredReviews.length && (
            <div ref={loaderRef} className="infinite-scroll-loader" style={{ padding: '20px', textAlign: 'center' }}>
              <p>Cargando más...</p>
            </div>
          )}
        </>
      ) : (
        <div className="no-results-empty-state">
          <div className="empty-state-icon-box">
            <Search size={48} />
          </div>
          <h3>¡Vaya! No hay coincidencias</h3>
          <p>No encontramos nada que coincida con "<strong>{searchTerm}</strong>". Prueba con otros términos o limpia los filtros.</p>
          <button className="btn-clear-filters-premium" onClick={() => { setSearchTerm(''); setCategoryFilter('all'); }}>
            Limpiar todos los filtros
          </button>
        </div>
      )}

      {shareReview && (
        <SocialCardModal 
          review={shareReview}
          initialImagePath={imageUrls[shareReview.id]}
          onClose={() => setShareReview(null)}
        />
      )}
    </div>
  )
}
