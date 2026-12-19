import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import en from './locales/en.json'
import mr from './locales/mr.json'
import hi from './locales/hi.json'

function syncHtmlLang(lng: string | undefined) {
  if (typeof document === 'undefined' || !lng) return
  const base = lng.split('-')[0]
  document.documentElement.lang = base === 'mr' || base === 'hi' ? base : 'en'
}

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      mr: { translation: mr },
      hi: { translation: hi },
    },
    supportedLngs: ['en', 'mr', 'hi'],
    nonExplicitSupportedLngs: true,
    fallbackLng: 'en',
    saveMissing: import.meta.env.DEV,
    missingKeyHandler: import.meta.env.DEV
      ? (lngs, _ns, key) => {
          console.warn(`[i18n] Missing translation key "${key}" for locale(s): ${lngs.join(', ')}`)
        }
      : undefined,
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator'],
      caches: ['localStorage'],
      lookupLocalStorage: 'tazatokri-lang',
    },
  })

syncHtmlLang(i18n.resolvedLanguage || i18n.language)
i18n.on('languageChanged', (lng) => {
  syncHtmlLang(lng)
})

export default i18n
