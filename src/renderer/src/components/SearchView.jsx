import React, { useState, useEffect, useMemo } from 'react'
import { Search, Film, List, PlusCircle, Folders, Star, Award, TrendingUp, X } from 'lucide-react'
import PageHeader from './PageHeader'
import dataService from '../services/dataService'
import { useLanguage } from '../i18n/LanguageContext'

export default function SearchView({ categories = [], reviews = [], onSelectReview, onNavigate, onToggleSidebar }) {
  const { t } = useLanguage()
  const [searchTerm, setSearchTerm] = useState('')
  const [imageUrls, setImageUrls] = useState({})
  const [filteredResults, setFilteredResults] = useState({ categories: [], reviews: [] })

  const countTitles = (n) => t(n === 1 ? 'common.titles_one' : 'common.titles_other', { count: n })
  const countSections = (n) => t(n === 1 ? 'common.sections_one' : 'common.sections_other', { count: n })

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

  const stats = useMemo(() => {
    const total = reviews.length
    if (total === 0) {
      return { total: 0, avg: '0.0', topCategory: '—', topCategoryCount: 0, masterpieces: 0 }
    }
    const sum = reviews.reduce((acc, r) => acc + (Number(r.score) || 0), 0)
    const avg = (sum / total).toFixed(1)
    const masterpieces = reviews.filter((r) => (Number(r.score) || 0) >= 9).length

    const counts = new Map()
    for (const r of reviews) {
      const catName =
        r.category ||
        categories.find((c) => String(c.id) === String(r.category_id))?.name ||
        null
      if (catName) counts.set(catName, (counts.get(catName) || 0) + 1)
    }
    let topCategory = '—'
    let topCategoryCount = 0
    for (const [name, count] of counts.entries()) {
      if (count > topCategoryCount) {
        topCategory = name
        topCategoryCount = count
      }
    }
    return { total, avg, topCategory, topCategoryCount, masterpieces }
  }, [reviews, categories])

  const topRated = useMemo(() => {
    if (reviews.length < 2) return []
    return [...reviews]
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, 6)
  }, [reviews])

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredResults({ categories: [], reviews: [] })
      return
    }

    const term = searchTerm.toLowerCase().trim()

    const matches = (text) => {
      if (!text) return false
      const lowerText = text.toLowerCase()
      if (lowerText.includes(term)) return true
      const words = lowerText.split(/\s+/)
      return words.some((word) => word.startsWith(term))
    }

    const filteredCats = categories.filter((cat) => matches(cat.name))

    const filteredRevs = reviews.filter((rev) => {
      const titleMatch = matches(rev.title)
      const notesMatch = matches(rev.notes)
      const catName = rev.category || categories.find((c) => String(c.id) === String(rev.category_id))?.name
      const categoryMatch = catName && matches(catName)
      return titleMatch || categoryMatch || notesMatch
    })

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
      <div className="dashboard-view search-view">
        <PageHeader
          title={t('home.searchTitle')}
          subtitle={t('home.searchSubtitle', { query: searchTerm.trim() })}
          onToggleSidebar={onToggleSidebar}
        />

        <div className="search-bar-modern" style={{ marginBottom: '28px' }}>
          <Search size={18} />
          <input
            type="text"
            placeholder={t('home.searchInputPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            autoFocus
          />
          <button
            type="button"
            className="clear-search"
            onClick={() => setSearchTerm('')}
            aria-label={t('home.clearSearch')}
          >
            <X size={14} />
          </button>
        </div>

        <div className="search-results">
          {filteredResults.categories.length > 0 && (
            <div className="search-section">
              <h3>{t('home.foundCategories')}</h3>
              <div className="categories-grid" style={{ marginTop: '16px' }}>
                {filteredResults.categories.map((cat) => (
                  <div key={cat.id} className="category-item mini-pill" onClick={() => onNavigate('categories')}>
                    {cat.name}
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredResults.reviews.length > 0 ? (
            <div className="search-section">
              <h3>{t('home.foundReviews', { count: filteredResults.reviews.length })}</h3>
              <div className="recent-grid" style={{ marginTop: '20px' }}>
                {filteredResults.reviews.map((rev) => (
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
                        {(rev.score || 0).toFixed(1)}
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
              <h3>{t('home.noResultsTitle')}</h3>
              <p>{t('home.noResultsBody', { query: searchTerm })}</p>
              <button type="button" className="btn-clear-filters-premium" onClick={() => setSearchTerm('')}>
                {t('home.clearSearch')}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard-view">
      <PageHeader
        title="Notees"
        accent
        onToggleSidebar={onToggleSidebar}
        actions={
          <button
            type="button"
            className="btn-header-cta desktop-only-action"
            onClick={() => onNavigate && onNavigate('add')}
          >
            <PlusCircle size={18} /> {t('home.newReview')}
          </button>
        }
      />

      <div className="search-bar-modern dashboard-search-bar">
        <Search size={18} />
        <input
          type="text"
          placeholder={t('home.searchPlaceholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {stats.total > 0 && (
        <div className="stats-strip">
          <div className="stat-tile">
            <span className="stat-tile-icon"><Film size={18} /></span>
            <div className="stat-tile-body">
              <strong>{stats.total}</strong>
              <span>{t('home.statReviews')}</span>
            </div>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-icon"><Star size={18} /></span>
            <div className="stat-tile-body">
              <strong>{stats.avg}</strong>
              <span>{t('home.statAvg')}</span>
            </div>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-icon"><TrendingUp size={18} /></span>
            <div className="stat-tile-body">
              <strong>{stats.topCategory}</strong>
              <span>{t('home.statTopCat')}</span>
            </div>
          </div>
          <div className="stat-tile">
            <span className="stat-tile-icon"><Award size={18} /></span>
            <div className="stat-tile-body">
              <strong>{stats.masterpieces}</strong>
              <span>{t('home.statMasterpieces')}</span>
            </div>
          </div>
        </div>
      )}

      <div className="modules-row-3">
        <div className="module-card-mini" onClick={() => onNavigate('reviews')}>
          <div className="module-icon-small"><List size={22} /></div>
          <div className="module-info-small">
            <h3>{t('nav.reviews')}</h3>
            <span>{countTitles(reviews.length)}</span>
          </div>
        </div>

        <div className="module-card-mini" onClick={() => onNavigate('add')}>
          <div className="module-icon-small"><PlusCircle size={22} /></div>
          <div className="module-info-small">
            <h3>{t('home.addShort')}</h3>
            <span>{t('home.newReviewSub')}</span>
          </div>
        </div>

        <div className="module-card-mini" onClick={() => onNavigate('categories')}>
          <div className="module-icon-small"><Folders size={22} /></div>
          <div className="module-info-small">
            <h3>{t('nav.categories')}</h3>
            <span>{countSections(categories.length)}</span>
          </div>
        </div>
      </div>

      {reviews.length === 0 ? (
        <div className="dashboard-empty-hero">
          <div className="empty-state-icon-box">
            <Film size={44} />
          </div>
          <h3>{t('home.emptyTitle')}</h3>
          <p>{t('home.emptyBody')}</p>
          <button
            type="button"
            className="btn-clear-filters-premium"
            onClick={() => onNavigate && onNavigate('add')}
          >
            <PlusCircle size={18} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            {t('home.emptyCta')}
          </button>
        </div>
      ) : (
        <>
          <div className="dashboard-recent">
            <div className="section-header">
              <h2>{t('home.recentlyWatched')}</h2>
              <button type="button" className="btn-text" onClick={() => onNavigate && onNavigate('reviews')}>
                {t('home.viewAll')}
              </button>
            </div>
            <div className="recent-grid">
              {reviews.slice(0, 8).map((rev) => (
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

          {topRated.length > 0 && (
            <div className="dashboard-recent top-rated-section">
              <div className="section-header">
                <h2>{t('home.topRated')}</h2>
                <button type="button" className="btn-text" onClick={() => onNavigate && onNavigate('reviews')}>
                  {t('home.exploreList')}
                </button>
              </div>
              <div className="recent-grid">
                {topRated.map((rev) => (
                  <div
                    key={`top-${rev.id}`}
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
          )}
        </>
      )}
    </div>
  )
}
