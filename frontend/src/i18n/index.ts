import i18n, { type BackendModule } from 'i18next'
import { initReactI18next } from 'react-i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import en from './locales/en.json'

function syncHtmlLang(lng: string | undefined) {
  if (typeof document === 'undefined' || !lng) return
  const base = lng.split('-')[0]
  document.documentElement.lang = base === 'mr' || base === 'hi' ? base : 'en'
}

/**
 * English comes with the app and fills any gap. Marathi and Hindi are separate files, fetched only when
 * somebody reads the app in that language: together they were nearly half of the first download.
 */
const lazyLanguages: BackendModule = {
  type: 'backend',
  init: () => undefined,
  read: (language, _namespace, done) => {
    const file =
      language === 'mr'
        ? import('./locales/mr.json')
        : language === 'hi'
          ? import('./locales/hi.json')
          : null
    if (!file) return done(null, {})
    file.then(
      (texts) => done(null, texts.default),
      (error: Error) => done(error, null),
    )
  },
}

/** Resolves once the reader's language is there; the app starts after it, so no text flashes in English. */
export const i18nReady = i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .use(lazyLanguages)
  .init({
    resources: { en: { translation: en } },
    partialBundledLanguages: true,
    load: 'languageOnly',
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
