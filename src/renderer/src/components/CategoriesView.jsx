import React, { useState, useRef, useMemo } from 'react'
import dataService from '../services/dataService'
import PageHeader from './PageHeader'
import { useLanguage } from '../i18n/LanguageContext'
import { Plus, Trash2, Folders, Film, Tv, Monitor, PlayCircle, Clapperboard, Globe, ChevronLeft, ChevronRight, AlertCircle } from 'lucide-react'

const getCategoryIcon = (categoryName) => {
  const name = (categoryName || '').toLowerCase()
  if (name.includes('kdrama') || name.includes('k-drama') || name.includes('serie') || name.includes('drama')) return <Tv size={22} />
  if (name.includes('película') || name.includes('movie') || name.includes('film')) return <Film size={22} />
  if (name.includes('anime') || name.includes('🎌')) return <Monitor size={22} />
  if (name.includes('documental')) return <PlayCircle size={22} />
  if (name.includes('cdrama') || name.includes('jdrama') || name.includes('china') || name.includes('japón')) return <Globe size={22} />
  return <Clapperboard size={22} />
}

export default function CategoriesView({ categories = [], reviews = [], onRefresh, onSelectCategory, onToggleSidebar }) {
  const { t } = useLanguage()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [confirmDelete, setConfirmDelete] = useState(null)
  const itemsPerPage = 16

  const longPressTimer = useRef(null)
  const didLongPress = useRef(false)

  const countTitles = (n) => t(n === 1 ? 'common.titles_one' : 'common.titles_other', { count: n })
  const countSections = (n) => t(n === 1 ? 'common.sections_one' : 'common.sections_other', { count: n })

  const countsByCategory = useMemo(() => {
    const map = new Map()
    for (const r of reviews) {
      if (r.category_id != null) {
        const key = String(r.category_id)
        map.set(key, (map.get(key) || 0) + 1)
      }
    }
    return map
  }, [reviews])

  async function add(e) {
    e.preventDefault()
    if (!name.trim()) return

    setLoading(true)
    try {
      await dataService.addCategory(name.trim())
      setName('')
      onRefresh()
    } catch (error) {
      alert(t('categories.errAdd', { error: error.message }))
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!confirmDelete) return
    try {
      await dataService.deleteCategory(confirmDelete.id)
      setConfirmDelete(null)
      onRefresh()
    } catch (error) {
      alert(t('categories.errDelete', { error: error.message }))
    }
  }

  const handleTouchStart = (category) => {
    didLongPress.current = false
    longPressTimer.current = setTimeout(() => {
      didLongPress.current = true
      if (window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(50)
      }
      setConfirmDelete(category)
    }, 600)
  }

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
    }
  }

  const totalPages = Math.ceil(categories.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedCategories = categories.slice(startIndex, startIndex + itemsPerPage)

  return (
    <div className="categories-page">
      <PageHeader
        title={t('categories.title')}
        badge={countSections(categories.length)}
        onToggleSidebar={onToggleSidebar}
      />

      <form className="category-input-wrapper" onSubmit={add}>
        <input
          className="category-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('categories.placeholder')}
          disabled={loading}
        />
        <button
          type="submit"
          className="btn-add-category"
          disabled={loading || !name.trim()}
        >
          {loading ? '...' : <><Plus size={18} /> {t('common.add')}</>}
        </button>
      </form>

      {categories.length === 0 ? (
        <div className="empty-state-container">
          <Folders size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
          <p className="empty-state">{t('categories.empty')}</p>
        </div>
      ) : (
        <>
          <div className="categories-grid-3">
            {paginatedCategories.map((c) => {
              const count = countsByCategory.get(String(c.id)) || 0
              return (
                <div
                  key={c.id}
                  className="category-item-modern clean"
                  onClick={() => {
                    if (didLongPress.current) {
                      didLongPress.current = false
                      return
                    }
                    onSelectCategory && onSelectCategory(c.name)
                  }}
                  onTouchStart={() => handleTouchStart(c)}
                  onTouchEnd={handleTouchEnd}
                  onTouchCancel={handleTouchEnd}
                >
                  <button
                    type="button"
                    className="cat-delete-desktop-btn"
                    title={t('common.delete')}
                    aria-label={`${t('common.delete')} ${c.name}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setConfirmDelete(c)
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                  <div className="cat-icon-box">{getCategoryIcon(c.name)}</div>
                  <div className="cat-card-text">
                    <span className="cat-name-label">{c.name}</span>
                    <span className="cat-count-label">{countTitles(count)}</span>
                  </div>
                </div>
              )
            })}
          </div>

          {totalPages > 1 && (
            <div className="pagination-controls">
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage((p) => p - 1)}
                className="btn-page"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="page-info">
                {t('categories.pageOf', { current: currentPage, total: totalPages })}
              </span>
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage((p) => p + 1)}
                className="btn-page"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </>
      )}

      {confirmDelete && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal-confirm-delete" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon-header">
              <AlertCircle size={48} color="#ef4444" />
            </div>
            <h3>{t('categories.deleteTitle')}</h3>
            <p>{t('categories.deleteBody', { name: confirmDelete.name })}</p>
            <div className="modal-actions-vertical">
              <button type="button" className="btn-modal-danger" onClick={handleDelete}>
                <Trash2 size={18} /> {t('categories.deleteConfirm')}
              </button>
              <button type="button" className="btn-modal-cancel" onClick={() => setConfirmDelete(null)}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
