import React, { useEffect, useState, useCallback, useRef } from 'react'
import { onBackButtonPress, exit as exitApp } from '@tauri-apps/api/app'
import MainMenu from './components/MainMenu'
import CategoriesView from './components/CategoriesView'
import RecentRatings from './components/RecentRatings'
import AddReviewForm from './components/AddReviewForm'
import SearchView from './components/SearchView'
import ReviewDetail from './components/ReviewDetail'
import useIsMobile from './hooks/useIsMobile'
import './responsive-fix.css'
import dataService from './services/dataService'

export default function App() {
  const isMobile = useIsMobile()
  const [view, setView] = useState('home')
  const [categories, setCategories] = useState([])
  const [recent, setRecent] = useState([])
  const [selectedReview, setSelectedReview] = useState(null)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all')
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'system'
  })

  const [resolvedTheme, setResolvedTheme] = useState('dark')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // Sincronizar zona segura (barra de notificaciones y navegación) desde el puente Android
  useEffect(() => {
    const applyAndroidInsets = () => {
      const bridge = window.NoteesAndroid
      if (!bridge) return
      const top = Number(bridge.getSafeTopDp?.() ?? 0)
      const bottom = Number(bridge.getSafeBottomDp?.() ?? 0)
      const root = document.documentElement
      if (top > 0) root.style.setProperty('--safe-top', `${top}px`)
      if (bottom >= 0) root.style.setProperty('--safe-bottom', `${bottom}px`)
    }

    applyAndroidInsets()
    window.addEventListener('notees-insets', applyAndroidInsets)
    return () => window.removeEventListener('notees-insets', applyAndroidInsets)
  }, [])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

    const updateTheme = () => {
      if (theme === 'system') {
        setResolvedTheme(mediaQuery.matches ? 'dark' : 'light')
      } else {
        setResolvedTheme(theme)
      }
    }

    updateTheme()

    const handleChange = () => {
      if (theme === 'system') updateTheme()
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [theme])

  useEffect(() => {
    localStorage.setItem('theme', theme)
    const isLight = resolvedTheme === 'light'
    if (isLight) {
      document.body.classList.add('light-theme')
    } else {
      document.body.classList.remove('light-theme')
    }
    try {
      window.NoteesAndroid?.setLightStatusBar?.(isLight)
    } catch {
      // Ignorar fuera de Android
    }
  }, [theme, resolvedTheme])

  const toggleTheme = () => {
    const modes = ['light', 'dark', 'system']
    const currentIndex = modes.indexOf(theme)
    const nextIndex = (currentIndex + 1) % modes.length
    setTheme(modes[nextIndex])
  }

  const handleNavigate = useCallback((newView) => {
    if (newView === view) {
      if (isMobile) setSidebarOpen(false)
      return
    }
    setView(newView)
    if (isMobile) setSidebarOpen(false)
    const el = document.querySelector('.content')
    if (el) el.scrollTop = 0
  }, [view, isMobile])

  const handleBack = useCallback(() => {
    // 1. Si hay una reseña abierta, cerrarla
    if (selectedReview) {
      setSelectedReview(null)
      return true
    }

    // 2. Si el menú lateral está abierto, cerrarlo
    if (sidebarOpen) {
      setSidebarOpen(false)
      return true
    }

    // 3. Si no estamos en Inicio, regresar a Inicio
    if (view !== 'home') {
      setView('home')
      const el = document.querySelector('.content')
      if (el) el.scrollTop = 0
      return true
    }

    // 4. En Inicio, permitir salir de la app
    return false
  }, [view, selectedReview, sidebarOpen])

  const handleBackRef = useRef(handleBack)
  useEffect(() => {
    handleBackRef.current = handleBack
  }, [handleBack])

  // Botón Atrás nativo en Android (Tauri 2)
  useEffect(() => {
    if (!dataService.isTauri()) return
    let disposed = false
    let listener = null

    onBackButtonPress(() => {
      const handled = handleBackRef.current()
      if (!handled) {
        void exitApp(0)
      }
    })
      .then((l) => {
        if (disposed) {
          void l.unregister()
        } else {
          listener = l
        }
      })
      .catch(() => {
        // En escritorio onBackButtonPress no aplica
      })

    return () => {
      disposed = true
      if (listener) {
        void listener.unregister()
      }
    }
  }, [])

  useEffect(() => {
    async function init() {
      await dataService.seedCategories()
      await loadCategories()
      await loadRecent()
    }
    init()
  }, [])

  async function loadCategories() {
    const cats = await dataService.getCategories()
    setCategories(cats || [])
  }

  async function loadRecent() {
    const r = await dataService.getRecentReviews()
    setRecent(r || [])
    return r || []
  }

  const handleDeleteReview = () => {
    setSelectedReview(null)
    loadRecent()
  }

  const handleUpdateReview = async (reviewId) => {
    const updatedList = await loadRecent()
    const refreshed = updatedList.find(r => r.id === reviewId)
    setSelectedReview(refreshed || null)
  }

  const handleDataImported = async () => {
    await loadCategories()
    await loadRecent()
  }

  const handleSelectCategory = (categoryName) => {
    setSelectedCategoryFilter(categoryName)
    handleNavigate('reviews')
  }

  return (
    <div className={`app ${theme}-theme ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}>
      <div
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />
      <MainMenu
        currentView={view}
        onNavigate={handleNavigate}
        theme={theme}
        onToggleTheme={toggleTheme}
        isOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(prev => !prev)}
        onDataImported={handleDataImported}
      />
      <div className="content">
        {view === 'home' && (
          <SearchView
            categories={categories}
            reviews={recent}
            onSelectReview={setSelectedReview}
            onNavigate={handleNavigate}
            onToggleSidebar={() => setSidebarOpen(prev => !prev)}
          />
        )}
        {view === 'categories' && (
          <CategoriesView
            categories={categories}
            reviews={recent}
            onRefresh={loadCategories}
            onSelectCategory={handleSelectCategory}
            onToggleSidebar={() => setSidebarOpen(prev => !prev)}
          />
        )}
        {view === 'add' && (
          <AddReviewForm
            categories={categories}
            onSaved={() => { loadRecent(); handleNavigate('reviews') }}
            onToggleSidebar={() => setSidebarOpen(prev => !prev)}
          />
        )}
        {view === 'reviews' && (
          <RecentRatings
            reviews={recent}
            categories={categories}
            onSelectReview={setSelectedReview}
            initialCategoryFilter={selectedCategoryFilter}
            onCategoryChange={() => setSelectedCategoryFilter('all')}
            onNavigate={handleNavigate}
            onToggleSidebar={() => setSidebarOpen(prev => !prev)}
          />
        )}
      </div>

      {selectedReview && (
        <ReviewDetail
          review={selectedReview}
          onClose={() => setSelectedReview(null)}
          onDelete={handleDeleteReview}
          onUpdate={() => handleUpdateReview(selectedReview.id)}
        />
      )}
    </div>
  )
}
