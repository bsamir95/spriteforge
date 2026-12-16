export const defaults = Object.freeze({
  language: 'en',
  theme: 'dark',
  grid: false,
  snap: false,
  checkerboard: true,
})
const storeKey = 'spriteforge.preferences'
const appearance = matchMedia('(prefers-color-scheme: light)')

// A private window or embedded browser may disable storage entirely.
const session = new Map()
export function browserValue(key) {
  if (session.has(key)) return session.get(key)
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function remember(key, value) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
    session.delete(key)
    return true
  } catch {
    session.set(key, value)
    return false
  }
}

function normalize(next) {
  return {
    language: ['en', 'az', 'ru'].includes(next?.language) ? next.language : defaults.language,
    theme: ['dark', 'light', 'system'].includes(next?.theme) ? next.theme : defaults.theme,
    ...Object.fromEntries(
      ['grid', 'snap', 'checkerboard'].map((key) => [
        key,
        typeof next?.[key] === 'boolean' ? next[key] : defaults[key],
      ]),
    ),
  }
}

export function readPreferences() {
  try {
    const value = browserValue(storeKey)
    return normalize(value ? JSON.parse(value) : { theme: browserValue('theme') })
  } catch {
    return { ...defaults }
  }
}

export function savePreferences(value) {
  const next = normalize(value)
  const persisted = remember(storeKey, JSON.stringify(next))
  applyTheme(next.theme)
  return { ...next, persisted }
}

export function applyTheme(theme) {
  document.documentElement.classList.toggle(
    'light',
    theme === 'light' || (theme === 'system' && appearance.matches),
  )
}

appearance.addEventListener('change', () => {
  if (readPreferences().theme === 'system') applyTheme('system')
})
