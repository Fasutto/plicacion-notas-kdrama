import React, { createContext, useContext, useState, useMemo, useCallback, useEffect } from 'react'
import { LANGUAGES, TRANSLATIONS } from './translations'

const STORAGE_KEY = 'notees_lang'

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && TRANSLATIONS[saved]) return saved
  } catch {
    // Ignore storage errors
  }

  if (typeof navigator !== 'undefined') {
    const navLangs = navigator.languages?.length ? navigator.languages : [navigator.language]
    for (const raw of navLangs) {
      if (!raw) continue
      const base = raw.toLowerCase().split('-')[0]
      if (TRANSLATIONS[base]) return base
    }
  }
  return 'es'
}

const LanguageContext = createContext(null)

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang)

  const setLang = useCallback((next) => {
    if (!TRANSLATIONS[next]) return
    setLangState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // Ignore storage errors
    }
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const langInfo = useMemo(
    () => LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0],
    [lang]
  )

  const t = useCallback(
    (key, vars) => {
      const dict = TRANSLATIONS[lang] || TRANSLATIONS.es
      let str = dict[key] ?? TRANSLATIONS.es[key] ?? key
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          str = str.replaceAll(`{${k}}`, String(v ?? ''))
        }
      }
      return str
    },
    [lang]
  )

  const value = useMemo(
    () => ({
      lang,
      setLang,
      langInfo,
      languages: LANGUAGES,
      t,
    }),
    [lang, setLang, langInfo, t]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider')
  }
  return ctx
}
