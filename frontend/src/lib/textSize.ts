/** Larger words in the whole app, remembered on this phone. Every size follows the size of the page's root. */
const STORAGE_KEY = 'tazatokri-large-text'
const listeners = new Set<() => void>()

export function isLargeText(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function apply(large: boolean): void {
  document.documentElement.classList.toggle('large-text', large)
}

export function setLargeText(large: boolean): void {
  try {
    if (large) localStorage.setItem(STORAGE_KEY, '1')
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* private mode: still apply for this visit */
  }
  apply(large)
  listeners.forEach((listener) => listener())
}

export function subscribeTextSize(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Call once before the first render, so the words do not jump. */
export const initTextSize = () => apply(isLargeText())
