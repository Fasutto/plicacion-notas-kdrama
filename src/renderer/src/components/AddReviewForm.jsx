import React, { useState, useRef } from 'react'
import TitleAutocomplete from './TitleAutocomplete'
import dataService from '../services/dataService'
import { Film, Star, Tag, MessageSquare, Send, Loader2, Image as ImageIcon, X, ChevronDown, Menu } from 'lucide-react'


export default function AddReviewForm({ categories = [], onSaved, onToggleSidebar }) {
  const [title, setTitle] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [score, setScore] = useState(5.0)
  const [notes, setNotes] = useState('')
  const [tmdbImage, setTmdbImage] = useState(null)
  const [localImage, setLocalImage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false)
  const fileInputRef = useRef(null)

  function handleTitleSelect(item) {
    if (item.poster) {
      setTmdbImage(item.poster)
      setLocalImage(null) // Reset local image if TMDB is selected
    } else {
      setTmdbImage(null)
    }
  }

  function handleFileChange(e) {
    const file = e.target.files[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setLocalImage(reader.result)
        setTmdbImage(null) // Reset TMDB image if local is selected
      }
      reader.readAsDataURL(file)
    }
  }

  async function submit(e) {
    e.preventDefault()
    
    if (!title.trim()) {
      alert('Por favor ingresa el título')
      return
    }
    
    const existingReview = await dataService.findReviewByTitle(title.trim())
    if (existingReview) {
      alert(`Ya existe una valoración con el título "${existingReview.title}".`)
      return
    }
    
    if (!categoryId) {
      alert('Por favor selecciona una categoría')
      return
    }
    
    setLoading(true)
    
    try {
      let image_path = null
      
      if (localImage) {
        image_path = localImage // Save the data URL directly
      } else if (tmdbImage) {
        const result = await dataService.downloadImageFromUrl(tmdbImage)
        if (result.base64) {
          const filename = `${Date.now()}_tmdb_image.jpg`
          const res = await dataService.saveImage(filename, result.base64)
          image_path = res.filename
        } else if (result.url) {
          image_path = result.url
        }
      }
      
      await dataService.addReview({ title, category_id: categoryId || null, score, image_path, notes })
      
      onSaved && onSaved()
    } catch (error) {
      alert('Error al guardar: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const currentPreview = localImage || tmdbImage

  return (
    <div className="add-review-page">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px' }}>
        <button type="button" onClick={onToggleSidebar} style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}>
          <Menu size={28} />
        </button>
        <h1 style={{ margin: 0 }}>Nueva Reseña</h1>
      </div>

      <input 
        type="file" 
        ref={fileInputRef} 
        style={{ display: 'none' }} 
        accept="image/*" 
        onChange={handleFileChange} 
      />

      <div className="form-body-integrated">
        <form onSubmit={submit} className="modern-form-vertical">
          <div className="form-top-row" style={{ display: 'flex', gap: '24px', marginBottom: '32px' }}>
            <div 
              className="poster-uploader-square" 
              onClick={() => fileInputRef.current.click()} 
              style={{ 
                width: '120px', 
                height: '180px', 
                background: 'rgba(255,255,255,0.03)', 
                border: '1px dashed rgba(255,255,255,0.2)', 
                borderRadius: '16px', 
                display: 'flex', 
                flexDirection: 'column',
                alignItems: 'center', 
                justifyContent: 'center', 
                cursor: 'pointer',
                overflow: 'hidden',
                position: 'relative',
                flexShrink: 0
              }}
            >
              {currentPreview ? (
                <>
                  <img src={currentPreview} alt="Poster" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button 
                    type="button" 
                    onClick={(e) => { e.stopPropagation(); setTmdbImage(null); setLocalImage(null); }}
                    style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(0,0,0,0.6)', border: 'none', color: 'white', borderRadius: '50%', width: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', zIndex: 10 }}
                  >
                    <X size={14} />
                  </button>
                </>
              ) : (
                <>
                  <ImageIcon size={32} color="var(--text-muted)" style={{ marginBottom: '8px' }} />
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', padding: '0 8px' }}>Subir<br/>Imagen</span>
                </>
              )}
            </div>

            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="form-group-modern" style={{ marginBottom: 0 }}>
                <label><Film size={16} /> Título</label>
                <TitleAutocomplete 
                  value={title}
                  onChange={setTitle}
                  onSelectItem={handleTitleSelect}
                  className="input-modern"
                />
              </div>

              <div className="form-group-modern" style={{ marginBottom: 0 }}>
                <label><Tag size={16} /> Categoría</label>
                <div 
                  className="premium-select-trigger" 
                  onClick={() => setIsCategoryModalOpen(true)}
                >
                  <span>{categoryId ? categories.find(c => String(c.id) === String(categoryId))?.name : 'Seleccionar categoría...'}</span>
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
                            className={`select-option-item ${categoryId === String(cat.id) ? 'active' : ''}`}
                            onClick={() => { setCategoryId(String(cat.id)); setIsCategoryModalOpen(false); }}
                          >
                            {cat.name}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="form-group-modern">
            <label><Star size={16} /> Puntuación</label>
            <div className="score-slider-container">
              <input 
                type="range" 
                min="0" 
                max="10" 
                step="0.5"
                value={score}
                onChange={e => setScore(parseFloat(e.target.value))}
                className="score-slider"
              />
              <div className="score-display-big">
                {score.toFixed(1)}
              </div>
            </div>
          </div>

          <div className="form-group-modern">
            <label><MessageSquare size={16} /> Notas y Comentarios (Opcional)</label>
            <textarea 
              className="textarea-modern"
              value={notes} 
              onChange={e => setNotes(e.target.value)} 
              placeholder="¿Qué te pareció?"
              rows={4}
            />
          </div>

          <button type="submit" className="btn-publish-modern" disabled={loading}>
            {loading ? (
              <><Loader2 className="animate-spin" size={20} /> Guardando...</>
            ) : (
              <><Send size={20} /> Guardar Valoración</>
            )}
          </button>
        </form>
      </div>
    </div>
  )
}

