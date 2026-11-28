import React from 'react'
import { Menu } from 'lucide-react'
import useIsMobile from '../hooks/useIsMobile'
import { useLanguage } from '../i18n/LanguageContext'

export default function PageHeader({
  title,
  subtitle,
  badge,
  actions,
  onToggleSidebar,
  accent = false,
}) {
  const isMobile = useIsMobile()
  const { t } = useLanguage()

  return (
    <header className="page-header-bar">
      <div className="page-header-left">
        {isMobile && onToggleSidebar && (
          <button
            type="button"
            className="page-menu-btn"
            onClick={onToggleSidebar}
            aria-label={t('nav.openMenu')}
          >
            <Menu size={26} />
          </button>
        )}
        <div className="page-header-title-wrap">
          <div className="page-header-title-row">
            <h1 className={`page-header-title ${accent ? 'accent' : ''}`}>{title}</h1>
            {badge != null && <span className="page-header-badge">{badge}</span>}
          </div>
          {subtitle && !isMobile && <p className="page-header-subtitle">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  )
}
