import React, { useState, useRef } from 'react'
import dataService from '../services/dataService'
import { Plus, Trash2, Folders, Film, Tv, Monitor, PlayCircle, Library, Clapperboard, Globe, ChevronLeft, ChevronRight, AlertCircle, X, Menu } from 'lucide-react'

const getCategoryIcon = (categoryName) => {
  const name = (categoryName || '').toLowerCase()
  if (name.includes('kdrama') || name.includes('serie') || name.includes('drama')) return <Tv size={40} />
  if (name.includes('película') || name.includes('movie')) return <Film size={40} />
  if (name.includes('anime') || name.includes('🎌')) return <Monitor size={40} />
  if (name.includes('documental')) return <PlayCircle size={40} />
  if (name.includes('cdrama') || name.includes('jdrama') || name.includes('china') || name.includes('japón')) return <Globe size={40} />
  return <Clapperboard size={40} />
}

export default function CategoriesView({ categories = [], onRefresh, onToggleSidebar }) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [confirmDelete, setConfirmDelete] = useState(null) // Categoría a eliminar
  const itemsPerPage = 9
  
  const longPressTimer = useRef(null)

  async function add(e) {
    e.preventDefault()
    if (!name.trim()) return
    
    setLoading(true)
    try {
      await dataService.addCategory(name.trim())
      setName('')
      onRefresh()
    } catch (error) {
      alert('Error al agregar categoría: ' + error.message)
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
      alert('Error al eliminar categoría: ' + error.message)
    }
  }

  // --- Lógica de Larga Presión ---
  const handleTouchStart = (category) => {
    longPressTimer.current = setTimeout(() => {
      // Vibración opcional si está disponible (haptic feedback)
      if (window.navigator && window.navigator.vibrate) {
        window.navigator.vibrate(50)
      }
      setConfirmDelete(category)
    }, 600) // 600ms para considerar "larga presión"
  }

  const handleTouchEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
    }
  }

  // Pagination Logic
  const totalPages = Math.ceil(categories.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedCategories = categories.slice(startIndex, startIndex + itemsPerPage)

  return (
    <div className="categories-page">
      <div className="page-header" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button onClick={onToggleSidebar} style={{ background: 'transparent', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 0 }}>
          <Menu size={28} />
        </button>
        <h1 style={{ margin: 0 }}>Categorías</h1>
      </div>

      <div className="category-input-wrapper">
        <input 
          className="category-input"
          value={name} 
          onChange={e => setName(e.target.value)} 
          onKeyPress={e => e.key === 'Enter' && add(e)}
          placeholder="Crear nueva categoría..."
          disabled={loading}
        />
        <button 
          type="button" 
          className="btn-add-category" 
          onClick={add}
          disabled={loading || !name.trim()}
        >
          {loading ? '...' : <><Plus size={18} /> Añadir</>}
        </button>
      </div>

      {categories.length === 0 ? (
        <div className="empty-state-container">
          <Folders size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
          <p className="empty-state">No hay categorías aún.</p>
        </div>
      ) : (
        <>
          <div className="categories-grid-3">
            {paginatedCategories.map(c => (
              <div 
                key={c.id} 
                className="category-item-modern clean"
                onTouchStart={() => handleTouchStart(c)}
                onTouchEnd={handleTouchEnd}
                onMouseDown={() => handleTouchStart(c)} // Para pruebas en PC
                onMouseUp={handleTouchEnd}
                onMouseLeave={handleTouchEnd}
              >
                <div className="cat-icon-box">{getCategoryIcon(c.name)}</div>
                <span className="cat-name-label">{c.name}</span>
              </div>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="pagination-controls">
              <button 
                disabled={currentPage === 1} 
                onClick={() => setCurrentPage(p => p - 1)}
                className="btn-page"
              >
                <ChevronLeft size={20} />
              </button>
              <span className="page-info">Página {currentPage} de {totalPages}</span>
              <button 
                disabled={currentPage === totalPages} 
                onClick={() => setCurrentPage(p => p + 1)}
                className="btn-page"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Modal de Confirmación de Eliminación */}
      {confirmDelete && (
        <div className="modal-overlay" onClick={() => setConfirmDelete(null)}>
          <div className="modal-confirm-delete" onClick={e => e.stopPropagation()}>
            <div className="modal-icon-header">
              <AlertCircle size={48} color="#ef4444" />
            </div>
            <h3>¿Eliminar categoría?</h3>
            <p>
              Estás a punto de borrar <strong>"{confirmDelete.name}"</strong>.<br />
              Las valoraciones asociadas no se borrarán, pero se quedarán sin categoría.
            </p>
            <div className="modal-actions-vertical">
              <button className="btn-modal-danger" onClick={handleDelete}>
                <Trash2 size={18} /> Eliminar Categoría
              </button>
              <button className="btn-modal-cancel" onClick={() => setConfirmDelete(null)}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

