import React, { useEffect, useState, useCallback } from 'react'
import MainMenu from './components/MainMenu'
import CategoriesView from './components/CategoriesView'
import RecentRatings from './components/RecentRatings'
import AddReviewForm from './components/AddReviewForm'
import SearchView from './components/SearchView'
import ReviewDetail from './components/ReviewDetail'
import './responsive-fix.css'
import dataService from './services/dataService'
import { App as CapApp } from '@capacitor/app'

import { Menu } from 'lucide-react'

export default function App() {
  const [view, setView] = useState('home')
  const [categories, setCategories] = useState([])
  const [recent, setRecent] = useState([])
  const [selectedReview, setSelectedReview] = useState(null)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all')
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'system'
  })

  // Calculamos el tema real que se debe aplicar
  const [resolvedTheme, setResolvedTheme] = useState('dark')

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
    // Aplicamos la clase al body
    if (resolvedTheme === 'light') {
      document.body.classList.add('light-theme')
    } else {
      document.body.classList.remove('light-theme')
    }
  }, [theme, resolvedTheme])

  const toggleTheme = () => {
    const modes = ['light', 'dark', 'system']
    const currentIndex = modes.indexOf(theme)
    const nextIndex = (currentIndex + 1) % modes.length
    setTheme(modes[nextIndex])
  }

  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleNavigate = useCallback((newView) => {
    if (newView === view) return
    setView(newView)
    if (window.innerWidth <= 768) setSidebarOpen(false)
    const el = document.querySelector('.content')
    if (el) el.scrollTop = 0
  }, [view])

  const handleBack = useCallback(() => {
    // 1. Si hay una reseña abierta, cerrarla (esto nos mantiene en la vista actual)
    if (selectedReview) {
      setSelectedReview(null)
      return true
    }
    
    // 2. Si el menú lateral está abierto, cerrarlo
    if (sidebarOpen) {
      setSidebarOpen(false)
      return true
    }

    // 3. Lógica de Nodo: Si NO estamos en Inicio, ir a Inicio
    if (view !== 'home') {
      setView('home')
      return true // Indica que manejamos el evento y no debe salir de la app
    }

    // 4. Si ya estamos en el Inicio, retornar false para salir de la app
    return false
  }, [view, selectedReview, sidebarOpen])

  useEffect(() => {
    if (!window.Capacitor?.isNativePlatform()) return

    const backListener = CapApp.addListener('backButton', () => {
      const handled = handleBack()
      if (!handled) {
        CapApp.exitApp()
      }
    })

    return () => {
      backListener.then(l => l.remove())
    }
  }, [handleBack])


  // Swipe gesture for mobile
  const [touchStart, setTouchStart] = useState(null)
  const [touchEnd, setTouchEnd] = useState(null)
  const minSwipeDistance = 50

  const onTouchStart = (e) => {
    setTouchEnd(null)
    setTouchStart(e.targetTouches[0].clientX)
  }

  const onTouchMove = (e) => {
    setTouchEnd(e.targetTouches[0].clientX)
  }

  const onTouchEnd = () => {
    if (!touchStart || !touchEnd) return
    const distance = touchStart - touchEnd
    const isLeftSwipe = distance > minSwipeDistance
    const isRightSwipe = distance < -minSwipeDistance
    
    if (isRightSwipe && touchStart < 60) {
      setSidebarOpen(true)
    }
    if (isLeftSwipe && sidebarOpen) {
      setSidebarOpen(false)
    }
  }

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
    <div 
      className={`app ${theme}-theme ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      <div 
        className={`sidebar-overlay ${sidebarOpen ? 'active' : ''}`} 
        onClick={() => setSidebarOpen(false)}
      ></div>
      <MainMenu 
        currentView={view} 
        onNavigate={handleNavigate} 
        theme={theme}
        onToggleTheme={toggleTheme}
        isOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onDataImported={handleDataImported}
      />
      <div className="content">
        {!sidebarOpen && (
          <div 
            className="sidebar-edge-trigger" 
            onClick={() => setSidebarOpen(true)}
            title="Abrir menú"
          />
        )}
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
