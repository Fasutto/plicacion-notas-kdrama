import { useState, useEffect, useRef, useCallback } from 'react'
import dataService from '../services/dataService'
import { useLanguage } from '../i18n/LanguageContext'

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY || ''
const TMDB_BASE_URL = 'https://api.themoviedb.org/3'
const TMDB_IMAGE_BASE = 'https://image.tmdb.org/t/p/w500'

function normalizeText(value) {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

function suggestCategoryId(item, categories) {
  if (!item || !categories?.length) return ''

  const findByKeywords = (keywords) => {
    for (const kw of keywords) {
      const hit = categories.find((c) => normalizeText(c.name).includes(kw))
      if (hit) return String(hit.id)
    }
    return ''
  }

  const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : []
  const country = (item.country || '').toUpperCase()

  if (genreIds.includes(16)) {
    const anime = findByKeywords(['anime'])
    if (anime) return anime
  }
  if (item.type === 'Película') {
    const movie = findByKeywords(['pelicula', 'movie', 'cine', 'film'])
    if (movie) return movie
  }
  if (country === 'KR') {
    const kdrama = findByKeywords(['k-drama', 'kdrama', 'corea', 'korea', 'drama'])
    if (kdrama) return kdrama
  }
  if (country === 'JP') {
    const jdrama = findByKeywords(['j-drama', 'jdrama', 'japon', 'japan', 'drama'])
    if (jdrama) return jdrama
  }
  if (country === 'CN' || country === 'TW' || country === 'HK') {
    const cdrama = findByKeywords(['c-drama', 'cdrama', 'china', 'drama'])
    if (cdrama) return cdrama
  }
  return findByKeywords(['drama', 'serie']) || ''
}

async function searchTmdbWebFallback(query, tmdbLang) {
  if (!TMDB_API_KEY || TMDB_API_KEY === 'tu_api_key_aqui') {
    throw new Error('TMDB_API_KEY missing')
  }

  const runLang = async (lang) => {
    const [tvRes, moviesRes] = await Promise.all([
      fetch(`${TMDB_BASE_URL}/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=${lang}&include_adult=false`),
      fetch(`${TMDB_BASE_URL}/search/movie?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}&language=${lang}&include_adult=false`),
    ])
    if (!tvRes.ok || !moviesRes.ok) {
      throw new Error('network error')
    }
    const [tvData, moviesData] = await Promise.all([tvRes.json(), moviesRes.json()])
    const shows = (tvData.results || []).slice(0, 5).map((s) => ({
      id: `tv-${s.id}`,
      title: s.name,
      original_title: s.original_name && s.original_name !== s.name ? s.original_name : null,
      year: s.first_air_date ? new Date(s.first_air_date).getFullYear() : null,
      type: 'Serie',
      poster: s.poster_path ? `${TMDB_IMAGE_BASE}${s.poster_path}` : null,
      overview: s.overview || null,
      country: s.origin_country?.[0] || null,
      genre_ids: s.genre_ids || [],
    }))
    const movies = (moviesData.results || []).slice(0, 3).map((m) => ({
      id: `movie-${m.id}`,
      title: m.title,
      original_title: m.original_title && m.original_title !== m.title ? m.original_title : null,
      year: m.release_date ? new Date(m.release_date).getFullYear() : null,
      type: 'Película',
      poster: m.poster_path ? `${TMDB_IMAGE_BASE}${m.poster_path}` : null,
      overview: m.overview || null,
      country: m.origin_country?.[0] || null,
      genre_ids: m.genre_ids || [],
    }))
    return [...shows, ...movies].slice(0, 8)
  }

  const primary = tmdbLang || 'es-MX'
  const results = await runLang(primary)
  if (results.length === 0 && primary !== 'en-US') {
    return runLang('en-US')
  }
  return results
}

export default function useReviewDraft({ categories = [], onSaved }) {
  const { langInfo, t } = useLanguage()
  const [title, setTitle] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [score, setScore] = useState(8.0)
  const [notes, setNotes] = useState('')
  const [tmdbItem, setTmdbItem] = useState(null)
  const [tmdbImage, setTmdbImage] = useState(null)
  const [localImage, setLocalImage] = useState(null)

  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(null)
  const [hasSearched, setHasSearched] = useState(false)

  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState(null)

  const justSelectedRef = useRef(false)
  const searchSeqRef = useRef(0)

  const performSearch = useCallback(async (query) => {
    const seq = ++searchSeqRef.current
    setSearching(true)
    setSearchError(null)
    try {
      const results = dataService.isTauri()
        ? await dataService.searchTmdb(query, langInfo.tmdb)
        : await searchTmdbWebFallback(query, langInfo.tmdb)

      if (seq !== searchSeqRef.current) return
      const list = Array.isArray(results) ? results : []
      setSuggestions(list)
      setShowSuggestions(true)
      setHasSearched(true)
    } catch (err) {
      if (seq !== searchSeqRef.current) return
      const msg = err?.message || ''
      if (/api_key|TMDB_API_KEY/i.test(msg)) {
        setSearchError(t('add.tmdbNoKey'))
      } else if (/network|dns|connect|timeout|error sending request/i.test(msg)) {
        setSearchError(t('add.tmdbOffline'))
      } else {
        setSearchError(t('add.tmdbError', { error: msg || t('common.unknown') }))
      }
      setSuggestions([])
      setShowSuggestions(true)
      setHasSearched(true)
    } finally {
      if (seq === searchSeqRef.current) {
        setSearching(false)
      }
    }
  }, [langInfo.tmdb, t])

  useEffect(() => {
    if (justSelectedRef.current) {
      justSelectedRef.current = false
      return
    }

    const q = title.trim()
    if (q.length < 2) {
      searchSeqRef.current += 1
      setSuggestions([])
      setShowSuggestions(false)
      setSearchError(null)
      setHasSearched(false)
      setSearching(false)
      return
    }

    const timer = setTimeout(() => {
      performSearch(q)
    }, 380)

    return () => clearTimeout(timer)
  }, [title, performSearch])

  const handleTitleChange = (nextTitle) => {
    setTitle(nextTitle)
    setFormError(null)
    if (tmdbItem && nextTitle !== tmdbItem.title) {
      setTmdbItem(null)
    }
  }

  const handleSelectSuggestion = (item) => {
    justSelectedRef.current = true
    setTitle(item.title)
    setTmdbItem(item)
    setSuggestions([])
    setShowSuggestions(false)
    setSearchError(null)
    setHasSearched(false)
    setFormError(null)

    if (item.poster) {
      setTmdbImage(item.poster)
      setLocalImage(null)
    }

    const suggested = suggestCategoryId(item, categories)
    if (suggested) {
      setCategoryId(suggested)
    }

    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onloadend = () => {
      setLocalImage(reader.result)
      setTmdbImage(null)
    }
    reader.readAsDataURL(file)
    e.target.value = ''
  }

  const clearPoster = () => {
    setTmdbImage(null)
    setLocalImage(null)
  }

  const resetDraft = () => {
    setTitle('')
    setCategoryId('')
    setScore(8.0)
    setNotes('')
    setTmdbItem(null)
    setTmdbImage(null)
    setLocalImage(null)
    setSuggestions([])
    setShowSuggestions(false)
    setSearchError(null)
    setHasSearched(false)
    setFormError(null)
  }

  const submit = async (e) => {
    if (e) e.preventDefault()
    setFormError(null)

    const cleanTitle = title.trim()
    if (!cleanTitle) {
      setFormError(t('add.errTitle'))
      return false
    }

    if (!categoryId) {
      setFormError(t('add.errCategory'))
      return false
    }

    setLoading(true)
    try {
      const existingReview = await dataService.findReviewByTitle(cleanTitle)
      if (existingReview) {
        setFormError(t('add.errDuplicate', { title: existingReview.title }))
        return false
      }

      let image_path = null
      if (localImage) {
        image_path = localImage
      } else if (tmdbImage) {
        const result = await dataService.downloadImageFromUrl(tmdbImage)
        if (result?.base64) {
          const filename = `${Date.now()}_tmdb_image.jpg`
          const res = await dataService.saveImage(filename, result.base64)
          image_path = res.filename
        } else if (result?.url) {
          image_path = result.url
        }
      }

      await dataService.addReview({
        title: cleanTitle,
        category_id: categoryId || null,
        score,
        image_path,
        notes,
      })

      onSaved && onSaved()
      return true
    } catch (err) {
      setFormError(t('add.errSave', { error: err?.message || t('common.unknown') }))
      return false
    } finally {
      setLoading(false)
    }
  }

  return {
    title,
    setTitle: handleTitleChange,
    categoryId,
    setCategoryId: (id) => {
      setCategoryId(id)
      setFormError(null)
    },
    score,
    setScore,
    notes,
    setNotes,
    tmdbItem,
    currentPreview: localImage || tmdbImage,
    suggestions,
    showSuggestions,
    setShowSuggestions,
    searching,
    searchError,
    hasSearched,
    loading,
    formError,
    retrySearch: () => title.trim().length >= 2 && performSearch(title.trim()),
    handleSelectSuggestion,
    handleFileChange,
    clearPoster,
    resetDraft,
    submit,
  }
}
