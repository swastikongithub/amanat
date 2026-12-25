import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import now from '../i18n/now.js'

i18n.use(initReactI18next).init({
  lng: 'en',
  resources: { en: { translation: now } },
  interpolation: { escapeValue: false },
  // The browser tests fail on any error in the console, so no key without words gets through.
  saveMissing: true,
  missingKeyHandler: (languages, namespace, key) => console.error(`No words for "${key}"`),
})

let later
// The words that did not come with the first file. Whoever shows a page that needs them waits for this.
export const laterWords = () => (later ??= import('../i18n/later.js')
  .then(({ default: words }) => { i18n.addResourceBundle('en', 'translation', words, true) }, (err) => { later = undefined; throw err }))

export default i18n
