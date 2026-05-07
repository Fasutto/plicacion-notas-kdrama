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
  const [history, setHistory] = useState(['home'])
  const [categories, setCategories] = useState([])
  const [recent, setRecent] = useState([])
  const [selectedReview, setSelectedReview] = useState(null)
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('all')
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'dark')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleNavigate = useCallback((newView) => {
    if (newView === view) return
    setHistory(prev => [...prev, newView])
    setView(newView)
    if (window.innerWidth <= 768) setSidebarOpen(false)
  }, [view])

  const handleBack = useCallback(() => {
    if (selectedReview) {
      setSelectedReview(null)
      return true
    }
    if (sidebarOpen) {
      setSidebarOpen(false)
      return true
    }
    if (history.length > 1) {
      const newHistory = [...history]
      newHistory.pop()
      const prevView = newHistory[newHistory.length - 1]
      setHistory(newHistory)
      setView(prevView)
      return true
    }
    return false
  }, [history, selectedReview, sidebarOpen])

  useEffect(() => {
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

  useEffect(() => {
    localStorage.setItem('theme', theme)
  }, [theme])

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark')
  }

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
    loadCategories()
    loadRecent()
  }, [])

  async function loadCategories() {
    const cats = await dataService.getCategories()
    setCategories(cats || [])
  }

  async function loadRecent() {
    const r = await dataService.getRecentReviews()
    setRecent(r || [])
  }

  const handleDeleteReview = (reviewId) => {
    setSelectedReview(null)
    loadRecent()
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
      />
      <div className="content">
        {!sidebarOpen && (
          <button className="sidebar-toggle-floating" onClick={() => setSidebarOpen(true)}>
            <Menu size={24} />
          </button>
        )}
        {view === 'home' && (
          <SearchView 
            categories={categories} 
            reviews={recent}
            onSelectReview={setSelectedReview}
            onNavigate={handleNavigate}
          />
        )}
        {view === 'categories' && (
          <CategoriesView 
            categories={categories} 
            onRefresh={loadCategories}
            onSelectCategory={handleSelectCategory}
          />
        )}
        {view === 'add' && (
          <AddReviewForm categories={categories} onSaved={() => { loadRecent(); handleNavigate('reviews') }} />
        )}
        {view === 'reviews' && (
          <RecentRatings 
            reviews={recent}
            categories={categories}
            onSelectReview={setSelectedReview}
            initialCategoryFilter={selectedCategoryFilter}
            onCategoryChange={() => setSelectedCategoryFilter('all')}
          />
        )}
      </div>
      
      {selectedReview && (
        <ReviewDetail 
          review={selectedReview}
          onClose={() => setSelectedReview(null)}
          onDelete={handleDeleteReview}
        />
      )}
    </div>
  )
}
