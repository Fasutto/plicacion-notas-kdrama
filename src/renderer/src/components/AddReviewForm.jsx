import React, { useRef, useState } from 'react'
import {
  Search,
  Star,
  Tag,
  MessageSquare,
  Send,
  Loader2,
  Image as ImageIcon,
  X,
  Film,
  AlertCircle,
  Upload,
  Minus,
  Plus,
  ChevronDown,
  Check,
} from 'lucide-react'
import PageHeader from './PageHeader'
import useReviewDraft from '../hooks/useReviewDraft'
import useAdaptiveTheme from '../hooks/useAdaptiveTheme'
import { useLanguage } from '../i18n/LanguageContext'
import './AddReviewForm.css'

export default function AddReviewForm({ categories = [], onSaved, onToggleSidebar }) {
  const fileInputRef = useRef(null)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const { t } = useLanguage()
  const draft = useReviewDraft({ categories, onSaved })

  useAdaptiveTheme(draft.currentPreview, Boolean(draft.currentPreview))

  const selectedCategoryName = draft.categoryId
    ? categories.find((c) => String(c.id) === String(draft.categoryId))?.name
    : null

  const adjustScore = (delta) => {
    const next = Math.max(0, Math.min(10, Math.round((draft.score + delta) * 2) / 2))
    draft.setScore(next)
  }

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !draft.loading) {
      e.preventDefault()
      draft.submit()
    }
  }

  const formatKind = (kind) => (kind === 'Película' ? t('add.typeMovie') : t('add.typeShow'))

  const renderSearchBox = (inputId) => (
    <div className="tmdb-search-box">
      {draft.searching ? (
        <Loader2 size={17} className="tmdb-search-icon animate-spin" />
      ) : (
        <Search size={17} className="tmdb-search-icon" />
      )}
      <input
        id={inputId}
        type="text"
        value={draft.title}
        onChange={(e) => draft.setTitle(e.target.value)}
        onFocus={() => draft.suggestions.length > 0 && draft.setShowSuggestions(true)}
        placeholder={t('add.titlePlaceholder')}
        autoComplete="off"
      />
      {draft.title && (
        <button
          type="button"
          className="tmdb-clear-btn"
          onClick={() => draft.setTitle('')}
          aria-label={t('common.clear')}
        >
          <X size={14} />
        </button>
      )}
    </div>
  )

  const renderCategoryTrigger = () => (
    <button
      type="button"
      className={`category-picker-trigger ${!selectedCategoryName ? 'placeholder' : ''}`}
      onClick={() => setIsCategoryModalOpen(true)}
    >
      <span>{selectedCategoryName || t('add.selectCategory')}</span>
      <ChevronDown size={18} />
    </button>
  )

  return (
    <div className="add-review-shell" onKeyDown={handleKeyDown}>
      <PageHeader
        title={t('add.title')}
        subtitle={t('add.subtitle')}
        onToggleSidebar={onToggleSidebar}
      />

      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept="image/*"
        onChange={draft.handleFileChange}
      />

      <div className="add-review-layout">
        {/* Escritorio: Columna izquierda con póster grande y metadatos TMDB */}
        <aside className="poster-studio-column">
          <div
            className="poster-stage"
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && fileInputRef.current?.click()}
            aria-label={t('add.changePoster')}
          >
            {draft.currentPreview ? (
              <>
                <img src={draft.currentPreview} alt={draft.title || t('add.posterLabel')} />
                <button
                  type="button"
                  className="poster-clear-btn"
                  onClick={(e) => {
                    e.stopPropagation()
                    draft.clearPoster()
                  }}
                  aria-label={t('add.removePoster')}
                >
                  <X size={16} />
                </button>
                <div className="poster-stage-overlay">
                  <span className="poster-change-hint">
                    <Upload size={15} /> {t('add.changePoster')}
                  </span>
                </div>
              </>
            ) : (
              <div className="poster-empty-state">
                <div className="poster-empty-icon">
                  <ImageIcon size={28} />
                </div>
                <strong>{t('add.posterTitle')}</strong>
                <span>{t('add.posterDesc')}</span>
              </div>
            )}
          </div>

          {(draft.tmdbItem || draft.title.trim()) && (
            <div className="poster-meta-card">
              <h3 className="poster-meta-title">{draft.title.trim() || t('add.untitled')}</h3>
              {draft.tmdbItem?.original_title && (
                <div className="poster-meta-original">{draft.tmdbItem.original_title}</div>
              )}
              {draft.tmdbItem && (
                <div className="poster-meta-pills">
                  {draft.tmdbItem.type && <span className="meta-pill">{formatKind(draft.tmdbItem.type)}</span>}
                  {draft.tmdbItem.year && <span className="meta-pill">{draft.tmdbItem.year}</span>}
                  {draft.tmdbItem.country && <span className="meta-pill">{draft.tmdbItem.country}</span>}
                </div>
              )}
              {draft.tmdbItem?.overview && (
                <p className="poster-meta-overview">{draft.tmdbItem.overview}</p>
              )}
            </div>
          )}
        </aside>

        {/* Formulario principal */}
        <form onSubmit={draft.submit} className="review-form-panel">
          {/* Móvil: fila compacta Póster + Título y Categoría al lado */}
          <div className="mobile-top-compose">
            <div
              className={`mobile-poster-slot ${draft.currentPreview ? 'has-image' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
            >
              {draft.currentPreview ? (
                <>
                  <img src={draft.currentPreview} alt={draft.title || t('add.posterLabel')} />
                  <button
                    type="button"
                    className="mobile-poster-remove"
                    onClick={(e) => {
                      e.stopPropagation()
                      draft.clearPoster()
                    }}
                    aria-label={t('add.removePoster')}
                  >
                    <X size={12} />
                  </button>
                </>
              ) : (
                <>
                  <ImageIcon size={22} />
                  <span>{t('add.posterLabel')}</span>
                </>
              )}
            </div>

            <div className="mobile-top-fields">
              <div className="form-block">
                <label className="form-block-label" htmlFor="review-title-mobile">
                  <span className="form-block-label-left">
                    <Film size={14} /> {t('add.fieldTitle')}
                  </span>
                </label>
                {renderSearchBox('review-title-mobile')}
              </div>

              <div className="form-block">
                <span className="form-block-label">
                  <span className="form-block-label-left">
                    <Tag size={14} /> {t('add.fieldCategory')}
                  </span>
                </span>
                {renderCategoryTrigger()}
              </div>
            </div>
          </div>

          {/* Escritorio: bloque Título */}
          <div className="form-block desktop-title-block">
            <label className="form-block-label" htmlFor="review-title-desktop">
              <span className="form-block-label-left">
                <Search size={15} /> {t('add.fieldTitle')}
              </span>
              <span className="form-block-hint">{t('add.tmdbHint')}</span>
            </label>
            {renderSearchBox('review-title-desktop')}
          </div>

          {/* Resultados / estado TMDB (compartido móvil y escritorio) */}
          {draft.searchError && (
            <div className="tmdb-status-banner error">
              <span>{draft.searchError}</span>
              <button type="button" className="tmdb-retry-btn" onClick={draft.retrySearch}>
                {t('common.retry')}
              </button>
            </div>
          )}

          {draft.showSuggestions && !draft.searching && !draft.searchError && draft.hasSearched && draft.suggestions.length === 0 && (
            <div className="tmdb-status-banner">
              <span>{t('add.tmdbEmpty', { query: draft.title.trim() })}</span>
            </div>
          )}

          {draft.showSuggestions && draft.suggestions.length > 0 && (
            <div className="tmdb-results-grid">
              {draft.suggestions.map((item) => (
                <button
                  type="button"
                  key={item.id}
                  className="tmdb-result-card"
                  onClick={() => draft.handleSelectSuggestion(item)}
                >
                  <div className="tmdb-result-thumb">
                    {item.poster ? (
                      <img src={item.poster} alt={item.title} loading="lazy" />
                    ) : (
                      <Film size={18} />
                    )}
                  </div>
                  <div className="tmdb-result-info">
                    <span className="tmdb-result-title">{item.title}</span>
                    {item.original_title && (
                      <span className="tmdb-result-original">{item.original_title}</span>
                    )}
                    <span className="tmdb-result-meta">
                      <span className="tmdb-kind-badge">{formatKind(item.type)}</span>
                      {item.year && <span>{item.year}</span>}
                      {item.country && <span>· {item.country}</span>}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Escritorio: bloque Categoría */}
          <div className="form-block desktop-category-block">
            <span className="form-block-label">
              <span className="form-block-label-left">
                <Tag size={15} /> {t('add.fieldCategory')}
              </span>
              {draft.tmdbItem && draft.categoryId && (
                <span className="form-block-hint">{t('add.autoSuggested')}</span>
              )}
            </span>
            {renderCategoryTrigger()}
          </div>

          {/* Puntuación: barra única, limpia y con la misma paleta */}
          <div className="form-block">
            <span className="form-block-label">
              <span className="form-block-label-left">
                <Star size={15} /> {t('add.fieldScore')}
              </span>
            </span>

            <div className="rating-clean-bar">
              <button
                type="button"
                className="rating-step-btn"
                onClick={() => adjustScore(-0.5)}
                aria-label="-0.5"
              >
                <Minus size={15} />
              </button>

              <input
                type="range"
                min="0"
                max="10"
                step="0.5"
                value={draft.score}
                onChange={(e) => draft.setScore(parseFloat(e.target.value))}
                className="rating-slider-native"
                aria-label={t('add.fieldScore')}
              />

              <button
                type="button"
                className="rating-step-btn"
                onClick={() => adjustScore(0.5)}
                aria-label="+0.5"
              >
                <Plus size={15} />
              </button>

              <div className="rating-value-readout">
                <span className="rating-value-num">{draft.score.toFixed(1)}</span>
                <span className="rating-value-max">/ 10</span>
              </div>
            </div>
          </div>

          {/* Notas */}
          <div className="form-block">
            <label className="form-block-label" htmlFor="review-notes-input">
              <span className="form-block-label-left">
                <MessageSquare size={15} /> {t('add.fieldNotes')}
              </span>
              <span className="form-block-hint desktop-only-hint">{t('add.notesHint')}</span>
            </label>
            <textarea
              id="review-notes-input"
              className="notes-studio-textarea"
              value={draft.notes}
              onChange={(e) => draft.setNotes(e.target.value)}
              placeholder={t('add.notesPlaceholder')}
              rows={3}
            />
          </div>

          {draft.formError && (
            <div className="form-inline-error" role="alert">
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <span>{draft.formError}</span>
            </div>
          )}

          {/* Acciones */}
          <div className="form-actions-bar">
            <button
              type="button"
              className="btn-secondary-ghost desktop-only-clear"
              onClick={draft.resetDraft}
              disabled={draft.loading}
            >
              {t('common.clear')}
            </button>
            <button type="submit" className="btn-save-review" disabled={draft.loading}>
              {draft.loading ? (
                <>
                  <Loader2 className="animate-spin" size={18} /> {t('add.saving')}
                </>
              ) : (
                <>
                  <Send size={17} /> {t('add.saveBtn')}
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Modal selector de categoría (igual que antes, escalable para muchas categorías) */}
      {isCategoryModalOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsCategoryModalOpen(false)}>
          <div className="premium-select-modal" onClick={(e) => e.stopPropagation()}>
            <div className="select-modal-header">
              <h3>{t('add.chooseCategory')}</h3>
              <button type="button" className="btn-close-modal" onClick={() => setIsCategoryModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="select-modal-options">
              {categories.map((cat) => {
                const active = String(draft.categoryId) === String(cat.id)
                return (
                  <div
                    key={cat.id}
                    className={`select-option-item lang-option-row ${active ? 'active' : ''}`}
                    onClick={() => {
                      draft.setCategoryId(String(cat.id))
                      setIsCategoryModalOpen(false)
                    }}
                  >
                    <span>{cat.name}</span>
                    {active && <Check size={17} />}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
