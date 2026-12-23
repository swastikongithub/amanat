import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from '../i18n/en.json'

i18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: en } },
  interpolation: { escapeValue: false },
  // The browser tests fail on any error in the console, so no key without words gets through.
  saveMissing: true,
  missingKeyHandler: (languages, namespace, key) => console.error(`No words for "${key}"`),
})

export default i18n
