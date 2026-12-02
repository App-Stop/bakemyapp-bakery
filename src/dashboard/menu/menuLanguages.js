import { tenant } from '../../lib/tenant.js'
import { useRemote } from '../../lib/useRemote.js'

export const LANGUAGE_NAMES = { en: 'English', es: 'Spanish', ar: 'Arabic' }

/**
 * The languages the bakery's app offers besides the one the menu is written in (from `GET /store`).
 * Menu items take a translation for each of these; with only one language there is nothing to translate.
 */
export function useMenuLanguages() {
  const store = useRemote(() => tenant.get('store').catch(() => null), [])
  const data = store.data?.data
  const defaultLanguage = data?.defaultLanguage || 'en'
  const offered = data?.supportedLanguages || ['en']
  return { defaultLanguage, extra: offered.filter((code) => code !== defaultLanguage) }
}

/** The editable shape: every extra language with every field, empty when not translated yet. */
export const translationsForm = (translations = {}, languages = [], fields = ['name']) =>
  Object.fromEntries(languages.map((code) => [code, Object.fromEntries(fields.map((field) => [field, translations?.[code]?.[field] || '']))]))

/** What the API takes: trimmed, empty fields and languages dropped. Only offered languages are ever sent. */
export const translationsBody = (form = {}) => Object.fromEntries(Object.entries(form)
  .map(([code, fields]) => [code, Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, String(value ?? '').trim()]).filter(([, value]) => value))])
  .filter(([, fields]) => Object.keys(fields).length))

/**
 * Sending `translations` replaces all of an item's translations, so only send it when it really changed,
 * comparing against the saved translations of the languages the app offers now.
 */
export function translationsPatch(original = {}, form = {}) {
  const body = translationsBody(form)
  const before = translationsBody(Object.fromEntries(Object.keys(form).map((code) => [code, original?.[code] || {}])))
  return JSON.stringify(body) === JSON.stringify(before) ? undefined : body
}
