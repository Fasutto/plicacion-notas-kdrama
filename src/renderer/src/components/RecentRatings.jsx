import React, { useEffect, useState, useRef } from 'react'
import { Film, Search, Filter, X, ChevronDown, Share2, PlusCircle } from 'lucide-react'
import PageHeader from './PageHeader'
import SocialCardModal from './SocialCardModal'
import dataService from '../services/dataService'
import { useLanguage } from '../i18n/LanguageContext'

function getScoreClass(score) {
  if (score >= 9) return 'score-high'
  if (score >= 5) return 'score-medium'
  return 'score-low'
}

export default function RecentRatings({ reviews, categories = [], onSelectReview, initialCategoryFilter = 'all', onNavigate, onToggleSidebar }) {
  const { t, langInfo } = useLanguage()
  const [imageUrls, setImageUrls] = useState({})
  const [searchTerm, setSearchTerm] = useState('')
  const [categoryFilter, setCategoryFilter] = useState(initialCategoryFilter)
  const [visibleCount, setVisibleCount] = useState(18)
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false)
  const [shareReview, setShareReview] = useState(null)

  const loaderRef = useRef(null)

  const countTitles = (n) => t(n === 1 ? 'common.titles_one' : 'common.titles_other', { count: n })

  useEffect(() => {
    setVisibleCount(18)
  }, [searchTerm, categoryFilter])

  useEffect(() => {
    setCategoryFilter(initialCategoryFilter)
  }, [initialCategoryFilter])

  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const first = entries[0]
      if (first.isIntersecting) {
        setVisibleCount((prev) => prev + 18)
      }
    }, { threshold: 0.1 })

    const currentLoader = loaderRef.current
    if (currentLoader) {
      observer.observe(currentLoader)
    }

    return () => {
      if (currentLoader) observer.unobserve(currentLoader)
    }
  }, [loaderRef])

  useEffect(() => {
    let cancelled = false
    async function loadImagePaths() {
      const entries = await Promise.all(
        reviews
          .filter((r) => r.image_path)
          .map(async (review) => [review.id, await dataService.resolveImageUrl(review.image_path)])
      )
      if (cancelled) return
      const urls = {}
      for (const [id, url] of entries) {
        if (url) urls[id] = url
      }
      setImageUrls(urls)
    }
    loadImagePaths()
    return () => { cancelled = true }
  }, [reviews])

  const term = searchTerm.toLowerCase().trim()

  const matches = (text) => {
    if (!text) return false
    const lowerText = text.toLowerCase()
    if (lowerText.includes(term)) return true
    const words = lowerText.split(/\s+/)
    return words.some((word) => word.startsWith(term))
  }

  const filteredReviews = reviews.map((rev) => {
    if (!rev.category && rev.category_id && categories.length > 0) {
      const cat = categories.find((c) => String(c.id) === String(rev.category_id))
      if (cat) return { ...rev, category: cat.name }
    }
    return rev
  }).filter((rev) => {
    const matchesSearch = !term || matches(rev.title) || matches(rev.notes) || (rev.category && matches(rev.category))
    const matchesCategory =
      categoryFilter === 'all' ||
      rev.category === categoryFilter ||
      rev.category_id?.toString() === categoryFilter.toString()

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

  const addButton = (
    <button
      type="button"
      className="btn-header-cta"
      onClick={() => onNavigate && onNavigate('add')}
    >
      <PlusCircle size={17} /> {t('common.add')}
    </button>
  )

  if (!reviews || reviews.length === 0) {
    return (
      <div className="reviews-list-container">
        <PageHeader
          title={t('reviews.title')}
          badge={countTitles(0)}
          actions={addButton}
          onToggleSidebar={onToggleSidebar}
        />
        <div className="dashboard-empty-hero">
          <div className="empty-state-icon-box">
            <Film size={44} />
          </div>
          <h3>{t('reviews.emptyTitle')}</h3>
          <p>{t('reviews.emptyBody')}</p>
          <button
            type="button"
            className="btn-clear-filters-premium"
            onClick={() => onNavigate && onNavigate('add')}
          >
            {t('reviews.emptyCta')}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="reviews-list-container">
      <PageHeader
        title={t('reviews.title')}
        badge={countTitles(filteredReviews.length)}
        actions={addButton}
        onToggleSidebar={onToggleSidebar}
      />

      <div className="filters-section-modern" style={{ marginBottom: '24px' }}>
        <div className="search-bar-modern">
          <Search size={18} />
          <input
            type="text"
            placeholder={t('reviews.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button type="button" className="clear-search" onClick={() => setSearchTerm('')}>
              <X size={14} />
            </button>
          )}
        </div>

        <div className="category-filter-modern" onClick={() => setIsFilterModalOpen(true)}>
          <Filter size={18} />
          <span className="filter-label">
            {categoryFilter === 'all' ? t('reviews.categoriesFilter') : categoryFilter}
          </span>
          <ChevronDown size={16} className="filter-chevron" />
        </div>
      </div>

      {isFilterModalOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsFilterModalOpen(false)}>
          <div className="premium-select-modal" onClick={(e) => e.stopPropagation()}>
            <div className="select-modal-header">
              <h3>{t('reviews.filterByCategory')}</h3>
              <button type="button" className="btn-close-modal" onClick={() => setIsFilterModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="select-modal-options">
              <div
                className={`select-option-item ${categoryFilter === 'all' ? 'active' : ''}`}
                onClick={() => { setCategoryFilter('all'); setIsFilterModalOpen(false) }}
              >
                {t('reviews.allCategories')}
              </div>
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className={`select-option-item ${categoryFilter === cat.name ? 'active' : ''}`}
                  onClick={() => { setCategoryFilter(cat.name); setIsFilterModalOpen(false) }}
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
            {displayedReviews.map((rev) => (
              <div
                key={rev.id}
                className="review-list-card"
                onClick={() => onSelectReview && onSelectReview(rev)}
              >
                <div className={`list-card-score-floating ${getScoreClass(rev.score || 0)}`}>
                  {(rev.score || 0).toFixed(1)}
                </div>

                <button
                  type="button"
                  className="list-card-share-floating"
                  title={t('reviews.shareCard')}
                  onClick={(e) => {
                    e.stopPropagation()
                    setShareReview(rev)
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
                      <p className="no-notes-text">{t('reviews.noNotes')}</p>
                    )}
                  </div>

                  <div className="list-card-footer">
                    {rev.category && <span className="list-card-category">{rev.category}</span>}
                    <span>
                      {t('reviews.addedOn', {
                        date: rev.created_at
                          ? new Date(rev.created_at).toLocaleDateString(langInfo.locale)
                          : 'N/A',
                      })}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {visibleCount < filteredReviews.length && (
            <div ref={loaderRef} className="infinite-scroll-loader" style={{ padding: '20px', textAlign: 'center' }}>
              <p>{t('reviews.loadingMore')}</p>
            </div>
          )}
        </>
      ) : (
        <div className="no-results-empty-state">
          <div className="empty-state-icon-box">
            <Search size={48} />
          </div>
          <h3>{t('reviews.noMatchTitle')}</h3>
          <p>{t('reviews.noMatchBody', { query: searchTerm })}</p>
          <button
            type="button"
            className="btn-clear-filters-premium"
            onClick={() => { setSearchTerm(''); setCategoryFilter('all') }}
          >
            {t('reviews.clearFilters')}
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
