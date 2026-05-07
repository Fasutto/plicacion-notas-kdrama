import React, { useEffect, useState } from 'react'
import '../detail-modern.css'
import dataService from '../services/dataService'
import { X, Star, Calendar, Tag, Trash2, ArrowLeft } from 'lucide-react'

export default function ReviewDetail({ review, onClose, onDelete }) {
  const [imagePath, setImagePath] = useState(null)

  useEffect(() => {
    async function loadImage() {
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
    }
    loadImage()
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

              <button className="btn-delete-modern" onClick={handleDelete}>
                <Trash2 size={16} /> Eliminar valoración
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
