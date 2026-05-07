import React, { useState } from 'react'
import dataService from '../services/dataService'
import { Plus, Edit2, Trash2, Check, X, Folders, Film, Tv, Monitor, PlayCircle, Library, Clapperboard, Globe, ChevronLeft, ChevronRight } from 'lucide-react'

const getCategoryIcon = (categoryName) => {
  const name = (categoryName || '').toLowerCase()
  if (name.includes('kdrama') || name.includes('serie') || name.includes('drama')) return <Tv size={40} />
  if (name.includes('película') || name.includes('movie')) return <Film size={40} />
  if (name.includes('anime') || name.includes('🎌')) return <Monitor size={40} />
  if (name.includes('documental')) return <PlayCircle size={40} />
  if (name.includes('cdrama') || name.includes('jdrama') || name.includes('china') || name.includes('japón')) return <Globe size={40} />
  return <Clapperboard size={40} />
}

export default function CategoriesView({ categories = [], onRefresh, onSelectCategory }) {
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editingName, setEditingName] = useState('')
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 9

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

  function startEdit(cat, e) {
    e.stopPropagation()
    setEditingId(cat.id)
    setEditingName(cat.name)
  }

  function cancelEdit() {
    setEditingId(null)
    setEditingName('')
  }

  async function saveEdit(id, e) {
    e.stopPropagation()
    if (!editingName.trim()) return
    
    try {
      await dataService.updateCategory(id, editingName.trim())
      setEditingId(null)
      setEditingName('')
      onRefresh()
    } catch (error) {
      alert('Error al actualizar categoría: ' + error.message)
    }
  }

  async function remove(cat, e) {
    e.stopPropagation()
    if (window.confirm(`¿Estás seguro de eliminar la categoría "${cat.name}"? Las valoraciones asociadas quedarán sin categoría.`)) {
      try {
        await dataService.deleteCategory(cat.id)
        onRefresh()
      } catch (error) {
        alert('Error al eliminar categoría: ' + error.message)
      }
    }
  }

  function handleCategoryClick(category) {
    if (editingId !== category.id) {
      onSelectCategory && onSelectCategory(category.name)
    }
  }

  // Pagination Logic
  const totalPages = Math.ceil(categories.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const paginatedCategories = categories.slice(startIndex, startIndex + itemsPerPage)

  return (
    <div className="categories-page">
      <div className="page-header">
        <h1>Categorías</h1>
        <p>Organiza tu biblioteca por países, géneros o formatos.</p>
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
                className={`category-item-modern ${editingId === c.id ? 'editing' : ''}`}
                onClick={() => handleCategoryClick(c)}
              >
                {editingId === c.id ? (
                  <div className="category-editing">
                    <input
                      className="category-edit-input"
                      value={editingName}
                      onChange={e => setEditingName(e.target.value)}
                      onClick={e => e.stopPropagation()}
                      onKeyPress={e => e.key === 'Enter' && saveEdit(c.id, e)}
                      autoFocus
                    />
                    <div className="edit-actions">
                      <button className="btn-icon-circle" onClick={(e) => saveEdit(c.id, e)}><Check size={16} /></button>
                      <button className="btn-icon-circle" onClick={(e) => { e.stopPropagation(); cancelEdit(); }}><X size={16} /></button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="cat-actions">
                      <button className="btn-cat-mini" onClick={(e) => startEdit(c, e)}><Edit2 size={12} /></button>
                      <button className="btn-cat-mini del" onClick={(e) => remove(c, e)}><Trash2 size={12} /></button>
                    </div>
                    <div className="cat-icon-box">{getCategoryIcon(c.name)}</div>
                    <span className="cat-name-label">{c.name}</span>
                  </>
                )}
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
    </div>
  )
}
