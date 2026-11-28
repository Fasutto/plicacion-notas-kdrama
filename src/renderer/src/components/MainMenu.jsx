import React, { useState } from 'react'
import { Home, List, PlusCircle, Folders, Download, Upload, Moon, Sun, Smartphone, PanelLeftOpen, PanelLeftClose, Info, Heart, Mail, User, ExternalLink, X, Notebook } from 'lucide-react'
import dataService from '../services/dataService'

export default function MainMenu({ currentView, onNavigate, theme, onToggleTheme, isOpen, onToggleSidebar, onDataImported }) {
  const [loading, setLoading] = useState(false)
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const [devClickCount, setDevClickCount] = useState(0)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  function handleDevClick() {
    const newCount = devClickCount + 1
    if (newCount >= 10) {
      setShowEasterEgg(true)
      setDevClickCount(0)
      // Hide after some time
      setTimeout(() => setShowEasterEgg(false), 5000)
    } else {
      setDevClickCount(newCount)
    }
  }

  async function handleExport() {
    setLoading(true)
    try {
      const result = await dataService.exportData()
      if (result?.success) {
        alert('Datos exportados correctamente')
      } else if (result && !result.canceled) {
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
      const result = await dataService.importData()
      if (result?.success) {
        const { categories = 0, reviews = 0, skipped = 0 } = result.imported || {}
        const skippedMsg = skipped > 0 ? `, ${skipped} omitidas` : ''
        alert(`Importado: ${categories} categorías, ${reviews} reseñas${skippedMsg}`)
        if (onDataImported) {
          await onDataImported()
        } else {
          window.location.reload()
        }
      } else if (result && !result.canceled) {
        alert('Error al importar: ' + (result.error || 'Desconocido'))
      }
    } catch (error) {
      alert('Error: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const themeLabel = theme === 'dark' ? 'Oscuro' : theme === 'light' ? 'Claro' : 'Sistema'

  return (
    <>
      <div className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <h2 className="sidebar-brand-title">Notees</h2>
          <button
            type="button"
            className="sidebar-toggle sidebar-tooltip"
            onClick={onToggleSidebar}
            data-tooltip={isOpen ? 'Contraer menú' : 'Expandir menú'}
            aria-label={isOpen ? 'Contraer menú' : 'Expandir menú'}
            aria-expanded={isOpen}
          >
            {isOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          </button>
        </div>
        <nav className="menu-nav">
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'home' ? 'active' : ''}`}
            onClick={() => onNavigate('home')}
            data-tooltip="Inicio"
            aria-label="Inicio"
          >
            <Home size={20} />
            <span className="menu-label">Inicio</span>
          </button>
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'reviews' ? 'active' : ''}`}
            onClick={() => onNavigate('reviews')}
            data-tooltip="Mis Notas"
            aria-label="Mis Notas"
          >
            <List size={20} />
            <span className="menu-label">Mis Notas</span>
          </button>

          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'add' ? 'active' : ''}`}
            onClick={() => onNavigate('add')}
            data-tooltip="Añadir Reseña"
            aria-label="Añadir Reseña"
          >
            <PlusCircle size={20} />
            <span className="menu-label">Añadir Reseña</span>
          </button>
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'categories' ? 'active' : ''}`}
            onClick={() => onNavigate('categories')}
            data-tooltip="Categorías"
            aria-label="Categorías"
          >
            <Folders size={20} />
            <span className="menu-label">Categorías</span>
          </button>

          <button
            type="button"
            className="menu-button sidebar-tooltip"
            onClick={handleExport}
            disabled={loading}
            data-tooltip="Exportar"
            aria-label="Exportar respaldo"
          >
            <Download size={20} />
            <span className="menu-label">Exportar</span>
          </button>

          {dataService.isTauri() && (
            <button
              type="button"
              className="menu-button sidebar-tooltip"
              onClick={handleImport}
              disabled={loading}
              data-tooltip="Importar"
              aria-label="Importar respaldo"
            >
              <Upload size={20} />
              <span className="menu-label">Importar</span>
            </button>
          )}
          
        </nav>

        <div className="sidebar-footer">
          <div className="footer-top-row">
            <button
              type="button"
              className={`theme-switch sidebar-tooltip ${theme}`}
              onClick={onToggleTheme}
              data-tooltip={`Tema: ${themeLabel}`}
              aria-label={`Cambiar tema (actual: ${themeLabel})`}
            >
              <div className="switch-handle">
                {theme === 'dark' && <Moon size={18} />}
                {theme === 'light' && <Sun size={18} />}
                {theme === 'system' && <Smartphone size={18} />}
              </div>
              <span className="theme-text">{themeLabel}</span>
            </button>

            <button
              type="button"
              className="btn-info-about sidebar-tooltip"
              onClick={() => setIsAboutOpen(true)}
              data-tooltip="Acerca de Notees"
              aria-label="Acerca de Notees"
            >
              <Info size={20} />
            </button>
          </div>
        </div>
      </div>

      {/* About Modal Premium */}
      {isAboutOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsAboutOpen(false)}>
          <div className="about-modal-card" onClick={e => e.stopPropagation()}>
            <div className="about-modal-header">
              <div className="about-logo"><Notebook size={28} /></div>
              <button className="btn-close-about" onClick={() => setIsAboutOpen(false)}>
                <X size={20} />
              </button>
            </div>


            <div className="about-modal-body">
              <header className="about-app-header">
                <h1>Notees</h1>
                <span className="version-tag">v1.2.0 Premium</span>
              </header>

              <p className="about-description">
                Notees es tu espacio personal para revivir cada emoción de tus historias favoritas. Creada con pasión para que nunca olvides ese momento especial en tu serie o película preferida. ¡Gracias por dejarme ser parte de tu aventura cinéfila!
              </p>



              <div className="about-section dev-section">
                <div className="section-label"><User size={14} /> Desarrollador</div>
                <div className="dev-name" onClick={handleDevClick} style={{ cursor: 'pointer' }}>Fasutto</div>
                <p className="dev-quote">"Hecho con <Heart size={14} fill="currentColor" /> para la comunidad de fans."</p>
                
                {showEasterEgg && (
                  <div className="easter-egg-elegant">
                    <Heart size={18} className="heart-pulse" />
                    <span>¡Atención! El desarrollador busca novia.</span>
                  </div>
                )}
              </div>


              <div className="about-section contact-section">
                <div className="section-label"><Mail size={14} /> Contacto & Feedback</div>
                <div className="contact-links">
                  <a href="mailto:fasutto.info@gmail.com" className="contact-item">
                    <Mail size={18} />
                    <span>Enviar Email</span>
                  </a>
                  <div className="contact-item ghost">
                    <ExternalLink size={18} />
                    <span>Más en redes</span>
                  </div>
                </div>
              </div>

            </div>

            <div className="about-modal-footer">
              <p>© 2026 Fasutto. Todos los derechos reservados.</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}


