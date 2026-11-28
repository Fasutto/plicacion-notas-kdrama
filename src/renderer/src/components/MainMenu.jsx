import React, { useState } from 'react'
import { Home, List, PlusCircle, Folders, Download, Upload, Moon, Sun, Smartphone, ChevronLeft, ChevronRight, Info, Heart, Mail, User, ExternalLink, X, Notebook } from 'lucide-react'

export default function MainMenu({ currentView, onNavigate, theme, onToggleTheme, isOpen, onToggleSidebar }) {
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
    <>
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
            <Home size={20} />
            {isOpen && <span>Inicio</span>}
          </button>
          <button 
            className={`menu-button ${currentView === 'reviews' ? 'active' : ''}`} 
            onClick={() => onNavigate('reviews')}
          >
            <List size={20} />
            {isOpen && <span>Mis Notas</span>}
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
          <div className="footer-top-row">
            <div className={`theme-switch ${theme}`} onClick={onToggleTheme}>
              <div className="switch-handle">
                {theme === 'dark' && <Moon size={18} />}
                {theme === 'light' && <Sun size={18} />}
                {theme === 'system' && <Smartphone size={18} />}
              </div>
              {isOpen && (
                <span className="theme-text">
                  {theme === 'dark' ? 'Oscuro' : theme === 'light' ? 'Claro' : 'Sistema'}
                </span>
              )}
            </div>

            <button 
              className="btn-info-about" 
              onClick={() => setIsAboutOpen(true)}
              title="Acerca de Notees"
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


