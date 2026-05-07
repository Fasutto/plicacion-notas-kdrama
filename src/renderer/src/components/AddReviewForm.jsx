import React, { useState } from 'react'
import TitleAutocomplete from './TitleAutocomplete'
import dataService from '../services/dataService'
import { Film, Star, Tag, MessageSquare, Send, Loader2 } from 'lucide-react'

export default function AddReviewForm({ categories = [], onSaved }) {
  const [title, setTitle] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [score, setScore] = useState(5.0)
  const [notes, setNotes] = useState('')
  const [tmdbImage, setTmdbImage] = useState(null)
  const [loading, setLoading] = useState(false)

  function handleTitleSelect(item) {
    if (item.poster) {
      setTmdbImage(item.poster)
    } else {
      setTmdbImage(null)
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
    
    /* Notes are now optional */
    
    setLoading(true)
    
    try {
      let image_path = null
      
      if (tmdbImage) {
        const result = await dataService.downloadImageFromUrl(tmdbImage)
        const filename = `${Date.now()}_tmdb_image.jpg`
        if (result.base64) {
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

  return (
    <div className="add-review-page">
      <div className="add-review-card-vertical">
        <div className="form-poster-header">
          {tmdbImage ? (
            <img src={tmdbImage} alt="Poster" className="header-poster-img" />
          ) : (
            <div className="empty-poster-header">
              <Film size={48} />
              <span>Selecciona un título para ver el póster</span>
            </div>
          )}
        </div>

        <div className="form-body-integrated">
          <header className="form-header-centered">
            <h2>Nueva Reseña</h2>
            <p>Captura tu opinión sobre este drama</p>
          </header>

          <form onSubmit={submit} className="modern-form-vertical">
            <div className="form-group-modern">
              <label><Film size={16} /> Título</label>
              <TitleAutocomplete 
                value={title}
                onChange={setTitle}
                onSelectItem={handleTitleSelect}
                className="input-modern"
              />
            </div>

            <div className="form-row-balanced">
              <div className="form-group-modern">
                <label><Tag size={16} /> Categoría</label>
                <select 
                  className="select-modern"
                  value={categoryId} 
                  onChange={e => setCategoryId(e.target.value)}
                >
                  <option value="">Seleccionar...</option>
                  {categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}
                </select>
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
            </div>

            <div className="form-group-modern">
              <label><MessageSquare size={16} /> Notas y Comentarios (Opcional)</label>
              <textarea 
                className="textarea-modern"
                value={notes} 
                onChange={e => setNotes(e.target.value)} 
                placeholder="¿Qué te pareció? (Opcional)"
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
    </div>
  )
}
