import { createContext, useContext, useState, useMemo, useCallback } from 'react'
import { getTranslator } from '../i18n/translations'

const LanguageContext = createContext(null)

function loadLang() {
  try {
    const s = JSON.parse(localStorage.getItem('qp_settings') || '{}')
    return s.language || 'en'
  } catch {
    return 'en'
  }
}

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(loadLang)

  const changeLang = useCallback((code) => {
    setLang(code)
    document.documentElement.lang = code
    document.documentElement.dir  = code === 'ar' ? 'rtl' : 'ltr'
  }, [])

  const t = useMemo(() => getTranslator(lang), [lang])

  return (
    <LanguageContext.Provider value={{ lang, changeLang, t }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLang() {
  return useContext(LanguageContext)
}
