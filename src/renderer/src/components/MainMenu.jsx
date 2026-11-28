import React, { useState } from 'react'
import {
  Home,
  List,
  PlusCircle,
  Folders,
  Download,
  Upload,
  Moon,
  Sun,
  Smartphone,
  PanelLeftOpen,
  PanelLeftClose,
  Info,
  Heart,
  Mail,
  User,
  ExternalLink,
  X,
  Notebook,
  Globe,
  Check,
} from 'lucide-react'
import dataService from '../services/dataService'
import useIsMobile from '../hooks/useIsMobile'
import { useLanguage } from '../i18n/LanguageContext'

export default function MainMenu({ currentView, onNavigate, theme, onToggleTheme, isOpen, onToggleSidebar, onDataImported }) {
  const isMobile = useIsMobile()
  const { lang, setLang, langInfo, languages, t } = useLanguage()
  const [loading, setLoading] = useState(false)
  const [isAboutOpen, setIsAboutOpen] = useState(false)
  const [isLangOpen, setIsLangOpen] = useState(false)
  const [devClickCount, setDevClickCount] = useState(0)
  const [showEasterEgg, setShowEasterEgg] = useState(false)

  function handleDevClick() {
    const newCount = devClickCount + 1
    if (newCount >= 10) {
      setShowEasterEgg(true)
      setDevClickCount(0)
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
        alert(t('backup.exportOk'))
      } else if (result && !result.canceled) {
        alert(t('backup.exportErr', { error: result.error || t('common.unknown') }))
      }
    } catch (error) {
      alert(t('common.error', { error: error.message }))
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
        const skippedMsg = skipped > 0 ? t('backup.importSkipped', { count: skipped }) : ''
        alert(t('backup.importOk', { categories, reviews, skipped: skippedMsg }))
        if (onDataImported) {
          await onDataImported()
        } else {
          window.location.reload()
        }
      } else if (result && !result.canceled) {
        alert(t('backup.importErr', { error: result.error || t('common.unknown') }))
      }
    } catch (error) {
      alert(t('common.error', { error: error.message }))
    } finally {
      setLoading(false)
    }
  }

  const themeLabel =
    theme === 'dark' ? t('theme.dark') : theme === 'light' ? t('theme.light') : t('theme.system')

  return (
    <>
      <div className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
        <div className="sidebar-header">
          <h2 className="sidebar-brand-title">Notees</h2>
          {!isMobile && (
            <button
              type="button"
              className="sidebar-toggle sidebar-tooltip"
              onClick={onToggleSidebar}
              data-tooltip={isOpen ? t('nav.collapseMenu') : t('nav.expandMenu')}
              aria-label={isOpen ? t('nav.collapseMenu') : t('nav.expandMenu')}
              aria-expanded={isOpen}
            >
              {isOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
            </button>
          )}
        </div>
        <nav className="menu-nav">
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'home' ? 'active' : ''}`}
            onClick={() => onNavigate('home')}
            data-tooltip={t('nav.home')}
            aria-label={t('nav.home')}
          >
            <Home size={20} />
            <span className="menu-label">{t('nav.home')}</span>
          </button>
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'reviews' ? 'active' : ''}`}
            onClick={() => onNavigate('reviews')}
            data-tooltip={t('nav.reviews')}
            aria-label={t('nav.reviews')}
          >
            <List size={20} />
            <span className="menu-label">{t('nav.reviews')}</span>
          </button>

          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'add' ? 'active' : ''}`}
            onClick={() => onNavigate('add')}
            data-tooltip={t('nav.add')}
            aria-label={t('nav.add')}
          >
            <PlusCircle size={20} />
            <span className="menu-label">{t('nav.add')}</span>
          </button>
          <button
            type="button"
            className={`menu-button sidebar-tooltip ${currentView === 'categories' ? 'active' : ''}`}
            onClick={() => onNavigate('categories')}
            data-tooltip={t('nav.categories')}
            aria-label={t('nav.categories')}
          >
            <Folders size={20} />
            <span className="menu-label">{t('nav.categories')}</span>
          </button>

          <button
            type="button"
            className="menu-button sidebar-tooltip"
            onClick={handleExport}
            disabled={loading}
            data-tooltip={t('nav.export')}
            aria-label={t('nav.export')}
          >
            <Download size={20} />
            <span className="menu-label">{t('nav.export')}</span>
          </button>

          {dataService.isTauri() && (
            <button
              type="button"
              className="menu-button sidebar-tooltip"
              onClick={handleImport}
              disabled={loading}
              data-tooltip={t('nav.import')}
              aria-label={t('nav.import')}
            >
              <Upload size={20} />
              <span className="menu-label">{t('nav.import')}</span>
            </button>
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="footer-top-row">
            <button
              type="button"
              className={`theme-switch sidebar-tooltip ${theme}`}
              onClick={onToggleTheme}
              data-tooltip={t('theme.tooltip', { mode: themeLabel })}
              aria-label={t('theme.tooltip', { mode: themeLabel })}
            >
              <div className="switch-handle">
                {theme === 'dark' && <Moon size={18} />}
                {theme === 'light' && <Sun size={18} />}
                {theme === 'system' && <Smartphone size={18} />}
              </div>
              <span className="theme-text">{themeLabel}</span>
            </button>

            <div className="footer-icon-actions">
              <button
                type="button"
                className="btn-info-about sidebar-tooltip"
                onClick={() => setIsLangOpen(true)}
                data-tooltip={`${t('nav.language')}: ${langInfo.native}`}
                aria-label={t('nav.chooseLanguage')}
              >
                <Globe size={19} />
              </button>

              <button
                type="button"
                className="btn-info-about sidebar-tooltip"
                onClick={() => setIsAboutOpen(true)}
                data-tooltip={t('nav.about')}
                aria-label={t('nav.about')}
              >
                <Info size={19} />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Selector de idioma */}
      {isLangOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsLangOpen(false)}>
          <div className="premium-select-modal" onClick={(e) => e.stopPropagation()}>
            <div className="select-modal-header">
              <h3>{t('nav.chooseLanguage')}</h3>
              <button type="button" className="btn-close-modal" onClick={() => setIsLangOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="select-modal-options">
              {languages.map((item) => {
                const active = item.code === lang
                return (
                  <div
                    key={item.code}
                    className={`select-option-item lang-option-row ${active ? 'active' : ''}`}
                    onClick={() => {
                      setLang(item.code)
                      setIsLangOpen(false)
                    }}
                  >
                    <span>{item.native}</span>
                    {active && <Check size={17} />}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* About Modal */}
      {isAboutOpen && (
        <div className="modal-overlay-inner" onClick={() => setIsAboutOpen(false)}>
          <div className="about-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="about-modal-header">
              <div className="about-logo"><Notebook size={28} /></div>
              <button type="button" className="btn-close-about" onClick={() => setIsAboutOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="about-modal-body">
              <header className="about-app-header">
                <h1>Notees</h1>
                <span className="version-tag">v1.3.0</span>
              </header>

              <p className="about-description">{t('about.description')}</p>

              <div className="about-section dev-section">
                <div className="section-label"><User size={14} /> {t('about.developer')}</div>
                <div className="dev-name" onClick={handleDevClick} style={{ cursor: 'pointer' }}>Fasutto</div>
                <p className="dev-quote">"{t('about.quote')}" <Heart size={13} fill="currentColor" style={{ verticalAlign: 'middle' }} /></p>

                {showEasterEgg && (
                  <div className="easter-egg-elegant">
                    <Heart size={18} className="heart-pulse" />
                    <span>¡Atención! El desarrollador busca novia.</span>
                  </div>
                )}
              </div>

              <div className="about-section contact-section">
                <div className="section-label"><Mail size={14} /> {t('about.contact')}</div>
                <div className="contact-links">
                  <a href="mailto:fasutto.info@gmail.com" className="contact-item">
                    <Mail size={18} />
                    <span>{t('about.sendEmail')}</span>
                  </a>
                  <div className="contact-item ghost">
                    <ExternalLink size={18} />
                    <span>{t('about.moreSocial')}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="about-modal-footer">
              <p>{t('about.rights')}</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
