import React, { useEffect, useState } from 'react'
import '../detail-modern.css'
import dataService from '../services/dataService'
import { X, Star, Calendar, Tag, Trash2, ArrowLeft, Edit2, Save, ChevronDown, Share2 } from 'lucide-react'
import useAdaptiveTheme from '../hooks/useAdaptiveTheme'
import SocialCardModal from './SocialCardModal'

export default function ReviewDetail({ review, onClose, onDelete, onUpdate }) {
  const [imagePath, setImagePath] = useState(null)
  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  
  // Activate adaptive theme based on the current imagePath
  useAdaptiveTheme(imagePath, true);

  const [isEditing, setIsEditing] = useState(false)
  const [categories, setCategories] = useState([])
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  
  // States for editing
  const [editedScore, setEditedScore] = useState(review.score || 0)
  const [editedNotes, setEditedNotes] = useState(review.notes || '')
  const [editedCategoryId, setEditedCategoryId] = useState(review.category_id || '')

  useEffect(() => {
    async function init() {
      // Load Image
      if (review.image_path) {
        if (review.image_path.startsWith('http') || review.image_path.startsWith('data:')) {
          setImagePath(review.image_path)
        } else {
          const res = await dataService.getImagePath(review.image_path)
          if (res.base64 && res.mimeType) {
            setImagePath(`data:${res.mimeType};base64,${res.base64}`)
          } else if (res.path) {
            setImagePath(res.path)
          }
        }
      }
      // Load Categories for the edit form
      const cats = await dataService.getCategories()
      setCategories(cats || [])
    }
    init()
  }, [review])

  const handleDelete = async () => {
    if (window.confirm(`¿Estás seguro de eliminar "${review.title}"? Esta acción no se puede deshacer.`)) {
      try {
        await dataService.deleteReview(review.id)
        onDelete && onDelete(review.id)
        onClose()
      } catch (error) {
        alert('❌ Error al eliminar la valoración: ' + error.message)
      }
    }
  }

  const handleUpdate = async () => {
    try {
      const updatedData = {
        score: Number(editedScore),
        notes: editedNotes,
        category_id: editedCategoryId
      }
      await dataService.updateReview(review.id, updatedData)
      
      // Update local view
      if (onUpdate) onUpdate()
      setIsEditing(false)
      
      // We might need to refresh the parent, but for now we close or just exit edit mode
      // Let's reload to see changes if App.jsx handles it
      window.location.reload() 
    } catch (error) {
      alert('❌ Error al actualizar: ' + error.message)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <button className="mobile-back-btn" onClick={onClose}>
          <ArrowLeft size={24} />
        </button>
        <button className="modal-close" onClick={onClose}>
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
                      <h3>Reseña Personal</h3>
                    </div>
                    <p className="detail-notes">{review.notes}</p>
                  </div>
                )}
                
                <div className="detail-footer-info">
                  <div className="detail-date">
                    <Calendar size={14} />
                    <span>Agregada el {new Date(review.created_at).toLocaleDateString('es-ES', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}</span>
                  </div>

                  <div className="detail-actions">
                    <button className="btn-share-orange" onClick={() => setIsShareModalOpen(true)}>
                      <Share2 size={16} /> Compartir
                    </button>
                    <button className="btn-edit-orange" onClick={() => setIsEditing(true)}>
                      <Edit2 size={16} /> Editar
                    </button>
                    <button className="btn-delete-modern" onClick={handleDelete}>
                      <Trash2 size={16} /> Eliminar
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="edit-form-container">
                <h2 className="edit-title">Editar Nota</h2>
                
                <div className="edit-field">
                  <label>Categoría</label>
                  <div 
                    className="premium-select-trigger" 
                    onClick={() => setIsCategoryModalOpen(true)}
                  >
                    <span>{editedCategoryId ? categories.find(c => String(c.id) === String(editedCategoryId))?.name : 'Seleccionar categoría...'}</span>
                    <ChevronDown size={18} />
                  </div>

                  {isCategoryModalOpen && (
                    <div className="modal-overlay-inner" onClick={() => setIsCategoryModalOpen(false)}>
                      <div className="premium-select-modal" onClick={e => e.stopPropagation()}>
                        <div className="select-modal-header">
                          <h3>Elegir Categoría</h3>
                          <button type="button" onClick={() => setIsCategoryModalOpen(false)}><X size={20} /></button>
                        </div>
                        <div className="select-modal-options">
                          {categories.map(cat => (
                            <div 
                              key={cat.id} 
                              className={`select-option-item ${String(editedCategoryId) === String(cat.id) ? 'active' : ''}`}
                              onClick={() => { setEditedCategoryId(cat.id); setIsCategoryModalOpen(false); }}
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
                  <label>Puntuación: <span className="score-badge">{editedScore}</span></label>
                  <input 
                    type="range" 
                    min="0" max="10" step="0.5" 
                    value={editedScore} 
                    onChange={(e) => setEditedScore(e.target.value)}
                    className="score-range"
                  />
                </div>

                <div className="edit-field">
                  <label>Tu Nota Personal</label>
                  <textarea 
                    value={editedNotes}
                    onChange={(e) => setEditedNotes(e.target.value)}
                    placeholder="Escribe aquí tus pensamientos sobre este drama..."
                  />
                </div>

                <div className="edit-actions">
                  <button className="btn-save-edit" onClick={handleUpdate}>
                    <Save size={18} /> Guardar Cambios
                  </button>
                  <button className="btn-cancel-edit" onClick={() => setIsEditing(false)}>
                    Cancelar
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

