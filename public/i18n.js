import { translations } from './locales.js'

export const languages = [
  ['en', 'English'],
  ['az', 'Azərbaycanca'],
  ['ru', 'Русский'],
]

let locale = 'en'

export function setLocale(value) {
  locale = languages.some(([code]) => code === value) ? value : 'en'
  document.documentElement.lang = locale
  document.title = 'Spriteforge · ' + t('Asset Studio')
  // Only nodes explicitly marked in the static HTML contain translation keys.
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n)
  for (const attr of ['aria-label', 'title', 'placeholder']) {
    for (const node of document.querySelectorAll('[data-i18n-' + attr + ']')) {
      node.setAttribute(attr, t(node.getAttribute('data-i18n-' + attr)))
    }
  }
}

export function t(key, params = {}) {
  const label = String(key ?? '')
  const keyboardSuffix = label.match(/^(.*?) (\([^()]+\))$/)
  const pair = Object.hasOwn(translations, label) ? translations[label] : undefined
  const suffixLabel =
    keyboardSuffix && Object.hasOwn(translations, keyboardSuffix[1])
      ? t(keyboardSuffix[1]) + ' ' + keyboardSuffix[2]
      : label
  return (pair?.[locale === 'az' ? 0 : locale === 'ru' ? 1 : -1] || suffixLabel).replace(
    /\{(\w+)\}/g,
    (match, name) => params[name] ?? match,
  )
}

// Form option values are API inputs. Translate their labels only.
export function optionLabel(value) {
  const label = String(value)
  const upper = label.charAt(0).toUpperCase() + label.slice(1)
  if (Object.hasOwn(translations, label)) return t(label)
  return locale !== 'en' && Object.hasOwn(translations, upper) ? t(upper) : label
}

// Animation tags are stable API IDs, not general UI vocabulary (e.g. water
// means a material outside animation and watering inside animation).
export function animationLabel(value) {
  const label = String(value ?? '')
  const key = 'animation-tag:' + label.toLowerCase()
  return locale !== 'en' && Object.hasOwn(translations, key) ? t(key) : label
}

export const localeTag = () => ({ en: 'en', az: 'az-Latn-AZ', ru: 'ru' })[locale]
export const formatDate = (value, timeOnly = false) =>
  new Intl.DateTimeFormat(
    localeTag(),
    timeOnly ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' },
  ).format(new Date(value))

export function errorText(error, code = error?.code) {
  const messages = {
    CONFLICT: 'Project conflict',
    LOCKED: 'Unlock the layer first.',
  }
  const variant=error?.message?.match(/^Variant (\d+) \[(.*)\]\n([\s\S]+)$/)
  if(variant)return t('Variant {number}: {entry}',{number:variant[1],entry:variant[2]})+'\n'+t(variant[3])
  const painted=error?.message?.match(/^Target (.+) has painted cels in the selection\. Explicitly allow replacing them\.$/)
  if(painted)return t('Target {layer} has painted cels in the selection. Explicitly allow replacing them.',{layer:painted[1]})
  return t(messages[code] || error?.message || 'Network error')
}
