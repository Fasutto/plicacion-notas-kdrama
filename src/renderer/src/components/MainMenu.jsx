import React, { useState } from 'react'
import { Search, List, PlusCircle, Folders, Download, Upload, Moon, Sun, ChevronLeft, ChevronRight } from 'lucide-react'

export default function MainMenu({ currentView, onNavigate, theme, onToggleTheme, isOpen, onToggleSidebar }) {
  const [loading, setLoading] = useState(false)

  async function handleExport() {
    setLoading(true)
    try {
      const result = await window.api.exportData()
      if (result.success) {
        alert('Datos exportados correctamente')
      } else if (!result.canceled) {
        alert('Error al exportar: ' + (result.error || 'Desconocido'))
      }
    } catch (error) {
      alert('Error: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  async function handleImport() {
    setLoading(true)
    try {
      const result = await window.api.importData()
      if (result.success) {
        alert(`Importado: ${result.imported.categories} categorías, ${result.imported.reviews} reseñas`)
        window.location.reload()
      } else if (!result.canceled) {
        alert('Error al importar: ' + (result.error || 'Desconocido'))
      }
    } catch (error) {
      alert('Error: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        <h2>Notees</h2>
        <button className="sidebar-toggle" onClick={onToggleSidebar}>
          {isOpen ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
        </button>
      </div>
      <nav className="menu-nav">
        <button 
          className={`menu-button ${currentView === 'home' ? 'active' : ''}`} 
          onClick={() => onNavigate('home')}
        >
          <Search size={20} />
          {isOpen && <span>Explorar</span>}
        </button>
        <button 
          className={`menu-button ${currentView === 'reviews' ? 'active' : ''}`} 
          onClick={() => onNavigate('reviews')}
        >
          <List size={20} />
          {isOpen && <span>Mis Valoraciones</span>}
        </button>
        <button 
          className={`menu-button ${currentView === 'add' ? 'active' : ''}`} 
          onClick={() => onNavigate('add')}
        >
          <PlusCircle size={20} />
          {isOpen && <span>Añadir Reseña</span>}
        </button>
        <button 
          className={`menu-button ${currentView === 'categories' ? 'active' : ''}`} 
          onClick={() => onNavigate('categories')}
        >
          <Folders size={20} />
          {isOpen && <span>Categorías</span>}
        </button>
        
      </nav>

      <div className="sidebar-footer">
        <div className={`theme-switch ${theme}`} onClick={onToggleTheme}>
          <div className="switch-handle">
            {theme === 'dark' ? <Moon size={16} fill="currentColor" /> : <Sun size={16} fill="currentColor" />}
          </div>
          {isOpen && <span className="theme-text">{theme === 'dark' ? 'Oscuro' : 'Claro'}</span>}
        </div>
      </div>
    </div>
  )
}
