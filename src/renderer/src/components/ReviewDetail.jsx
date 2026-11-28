import React, { useEffect, useState } from 'react'
import '../detail-modern.css'
import dataService from '../services/dataService'
import { X, Star, Calendar, Tag, Trash2, ArrowLeft, Edit2, Save, ChevronDown, Share2 } from 'lucide-react'
import useAdaptiveTheme from '../hooks/useAdaptiveTheme'
import SocialCardModal from './SocialCardModal'
import { useLanguage } from '../i18n/LanguageContext'

export default function ReviewDetail({ review, onClose, onDelete, onUpdate }) {
  const { t, langInfo } = useLanguage()
  const [imagePath, setImagePath] = useState(null)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)

  useAdaptiveTheme(imagePath, true)

  const [isEditing, setIsEditing] = useState(false)
  const [categories, setCategories] = useState([])
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)

  const [editedScore, setEditedScore] = useState(review.score || 0)
  const [editedNotes, setEditedNotes] = useState(review.notes || '')
  const [editedCategoryId, setEditedCategoryId] = useState(review.category_id || '')

  useEffect(() => {
    setEditedScore(review.score || 0)
    setEditedNotes(review.notes || '')
    setEditedCategoryId(review.category_id || '')

    let cancelled = false
    async function init() {
      const [resolvedImage, cats] = await Promise.all([
        dataService.resolveImageUrl(review.image_path),
        dataService.getCategories(),
      ])
      if (cancelled) return
      setImagePath(resolvedImage)
      setCategories(cats || [])
    }
    init()
    return () => { cancelled = true }
  }, [review])

  const handleDelete = async () => {
    if (window.confirm(t('detail.confirmDelete', { title: review.title }))) {
      try {
        await dataService.deleteReview(review.id)
        onDelete && onDelete(review.id)
        onClose()
      } catch (error) {
        alert(t('detail.errDelete', { error: error.message }))
      }
    }
  }

  const handleUpdate = async () => {
    try {
      const updatedData = {
        score: Number(editedScore),
        notes: editedNotes,
        category_id: editedCategoryId || null,
      }
      await dataService.updateReview(review.id, updatedData)
      setIsEditing(false)

      if (onUpdate) {
        await onUpdate()
      } else {
        window.location.reload()
      }
    } catch (error) {
      alert(t('detail.errUpdate', { error: error.message }))
    }
  }

  const formattedDate = review.created_at
    ? new Date(review.created_at).toLocaleDateString(langInfo.locale, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'N/A'

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="mobile-back-btn" onClick={onClose}>
          <ArrowLeft size={24} />
        </button>
        <button type="button" className="modal-close" onClick={onClose}>
          <X size={20} />
        </button>

        <div className="detail-container">
          <div className="detail-image-section">
            {imagePath ? (
              <>
                <img src={imagePath} alt={review.title} className="detail-image" />
                <div className="detail-image-overlay"></div>
              </>
            ) : (
              <div className="detail-no-image">
                <Star size={48} style={{ opacity: 0.1 }} />
              </div>
            )}
          </div>

          <div className="detail-info-section">
            {!isEditing ? (
              <>
                <div className="detail-header-group">
                  {review.category && (
                    <div className="detail-category-tag">
                      <Tag size={12} /> {review.category}
                    </div>
                  )}
                  <h2 className="detail-title">{review.title}</h2>
                </div>

                <div className="detail-score-box">
                  <Star size={20} fill="var(--primary)" />
                  <span className="score-val">{(review.score || 0).toFixed(1)}</span>
                  <span className="score-max">/ 10</span>
                </div>

                {review.notes && (
                  <div className="detail-notes-card">
                    <div className="notes-header">
                      <h3>{t('detail.personalReview')}</h3>
                    </div>
                    <p className="detail-notes">{review.notes}</p>
                  </div>
                )}

                <div className="detail-footer-info">
                  <div className="detail-date">
                    <Calendar size={14} />
                    <span>{t('detail.addedOn', { date: formattedDate })}</span>
                  </div>

                  <div className="detail-actions">
                    <button type="button" className="btn-share-orange" onClick={() => setIsShareModalOpen(true)}>
                      <Share2 size={16} /> {t('common.share')}
                    </button>
                    <button type="button" className="btn-edit-orange" onClick={() => setIsEditing(true)}>
                      <Edit2 size={16} /> {t('common.edit')}
                    </button>
                    <button type="button" className="btn-delete-modern" onClick={handleDelete}>
                      <Trash2 size={16} /> {t('common.delete')}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="edit-form-container">
                <h2 className="edit-title">{t('detail.editTitle')}</h2>

                <div className="edit-field">
                  <label>{t('add.fieldCategory')}</label>
                  <div
                    className="premium-select-trigger"
                    onClick={() => setIsCategoryModalOpen(true)}
                  >
                    <span>
                      {editedCategoryId
                        ? categories.find((c) => String(c.id) === String(editedCategoryId))?.name
                        : t('add.selectCategory')}
                    </span>
                    <ChevronDown size={18} />
                  </div>

                  {isCategoryModalOpen && (
                    <div className="modal-overlay-inner" onClick={() => setIsCategoryModalOpen(false)}>
                      <div className="premium-select-modal" onClick={(e) => e.stopPropagation()}>
                        <div className="select-modal-header">
                          <h3>{t('add.chooseCategory')}</h3>
                          <button type="button" onClick={() => setIsCategoryModalOpen(false)}>
                            <X size={20} />
                          </button>
                        </div>
                        <div className="select-modal-options">
                          {categories.map((cat) => (
                            <div
                              key={cat.id}
                              className={`select-option-item ${String(editedCategoryId) === String(cat.id) ? 'active' : ''}`}
                              onClick={() => {
                                setEditedCategoryId(cat.id)
                                setIsCategoryModalOpen(false)
                              }}
                            >
                              {cat.name}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="edit-field">
                  <label>
                    {t('add.fieldScore')}: <span className="score-badge">{Number(editedScore).toFixed(1)}</span>
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="10"
                    step="0.5"
                    value={editedScore}
                    onChange={(e) => setEditedScore(e.target.value)}
                    className="score-range"
                  />
                </div>

                <div className="edit-field">
                  <label>{t('detail.yourNote')}</label>
                  <textarea
                    value={editedNotes}
                    onChange={(e) => setEditedNotes(e.target.value)}
                    placeholder={t('detail.notePlaceholder')}
                  />
                </div>

                <div className="edit-actions">
                  <button type="button" className="btn-save-edit" onClick={handleUpdate}>
                    <Save size={18} /> {t('detail.saveChanges')}
                  </button>
                  <button type="button" className="btn-cancel-edit" onClick={() => setIsEditing(false)}>
                    {t('common.cancel')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {isShareModalOpen && (
        <SocialCardModal
          review={review}
          initialImagePath={imagePath}
          onClose={() => setIsShareModalOpen(false)}
        />
      )}
    </div>
  )
}
