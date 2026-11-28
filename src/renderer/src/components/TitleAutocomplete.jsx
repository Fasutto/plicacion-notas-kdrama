import React, { useState, useEffect, useRef } from 'react'
import dataService from '../services/dataService'

// En escritorio (Tauri) la búsqueda se hace en Rust usando TMDB_API_KEY.
// En web/móvil se lee VITE_TMDB_API_KEY desde .env.
const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY || ''
const TMDB_BASE_URL = 'https://api.themoviedb.org/3'
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500'

export default function TitleAutocomplete({ value, onChange, onSelectItem, className }) {
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [loading, setLoading] = useState(false)
  const timeoutRef = useRef(null)
  const wrapperRef = useRef(null)
  const justSelected = useRef(false)

  useEffect(() => {
    function handleClickOutside(event) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    // Si acabamos de seleccionar un ítem, no buscamos de nuevo
    if (justSelected.current) {
      justSelected.current = false
      return
    }

    if (value && value.length >= 2) {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      
      timeoutRef.current = setTimeout(() => {
        searchTitles(value)
      }, 500)
    } else {
      setSuggestions([])
      setShowSuggestions(false)
    }

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [value])

  async function searchTitles(query) {
    setLoading(true)
    try {
      if (dataService.isTauri()) {
        const results = await dataService.searchTmdb(query)
        const list = results || []
        setSuggestions(list.slice(0, 6))
        setShowSuggestions(list.length > 0)
        return
      }

      if (!TMDB_API_KEY || TMDB_API_KEY === 'tu_api_key_aqui') return

      const [moviesRes, tvRes] = await Promise.all([
        fetch(`${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=es`),
        fetch(`${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=es`)
      ])

      const moviesData = await moviesRes.json()
      const tvData = await tvRes.json()

      const combined = [
        ...(moviesData.results || []).slice(0, 3).map(m => ({
          id: `movie-${m.id}`,
          title: m.title,
          year: m.release_date ? new Date(m.release_date).getFullYear() : '',
          type: 'Película',
          poster: m.poster_path ? `${TMDB_IMAGE_BASE}${m.poster_path}` : null,
          overview: m.overview,
          country: m.origin_country && m.origin_country[0]
        })),
        ...(tvData.results || []).slice(0, 3).map(s => ({
          id: `tv-${s.id}`,
          title: s.name,
          year: s.first_air_date ? new Date(s.first_air_date).getFullYear() : '',
          type: 'Serie',
          poster: s.poster_path ? `${TMDB_IMAGE_BASE}${s.poster_path}` : null,
          overview: s.overview,
          country: s.origin_country && s.origin_country[0]
        }))
      ]

      setSuggestions(combined.slice(0, 6))
      setShowSuggestions(combined.length > 0)
    } catch (error) {
      console.error('Error al buscar títulos:', error)
    } finally {
      setLoading(false)
    }
  }

  function handleSelect(item) {
    justSelected.current = true // Bloqueamos la siguiente búsqueda
    onChange(item.title)
    setSuggestions([]) // Limpiamos las sugerencias
    setShowSuggestions(false) // Cerramos la lista
    
    // Quitar el foco del input para cerrar el teclado en móvil
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    if (onSelectItem) {
      onSelectItem(item)
    }
  }


  return (
    <div className="autocomplete-wrapper" ref={wrapperRef} style={{ width: '100%' }}>
      <input
        type="text"
        className={className}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
        required
        placeholder="Ej: Crash Landing on You, Spirited Away..."
        style={{ width: '100%' }}
      />
      
      {loading && <div className="autocomplete-loading">Buscando...</div>}
      
      {showSuggestions && suggestions.length > 0 && (
        <div className="autocomplete-suggestions">
          {suggestions.map((item, index) => (
            <div
              key={item.id || index}
              className="autocomplete-item"
              onClick={() => handleSelect(item)}
            >
              {item.poster && (
                <img 
                  src={item.poster} 
                  alt={item.title}
                  className="autocomplete-poster"
                />
              )}
              <div className="autocomplete-info">
                <div className="autocomplete-title">
                  {item.title}
                  {item.year && <span className="autocomplete-year"> ({item.year})</span>}
                </div>
                <div className="autocomplete-type">{item.type}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
