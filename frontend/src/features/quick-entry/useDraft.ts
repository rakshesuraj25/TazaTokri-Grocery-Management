import { useCallback, useState } from 'react'
import { todayIST } from '@/lib/dates'

export type Draft<T> = Record<number, T>

function load<T>(key: string): Draft<T> {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null') as {
      day: string
      values: Draft<T>
    } | null
    // Yesterday's unsaved prices are of no use today.
    return saved?.day === todayIST() ? saved.values : {}
  } catch {
    return {}
  }
}

/**
 * What was filled in but not saved yet, by vegetable. It survives a phone call, another page or a closed tab, and is
 * forgotten the next day.
 */
export function useDraft<T>(name: 'prices' | 'stock' | 'transport' | 'city') {
  const key = `tazatokri.quick-entry.${name}`
  const [draft, setDraft] = useState<Draft<T>>(() => load<T>(key))

  const change = useCallback(
    (update: (now: Draft<T>) => Draft<T>) =>
      setDraft((now) => {
        const next = update(now)
        try {
          if (Object.keys(next).length === 0) localStorage.removeItem(key)
          else localStorage.setItem(key, JSON.stringify({ day: todayIST(), values: next }))
        } catch {
          // Private window: the draft lasts until the page is closed.
        }
        return next
      }),
    [key],
  )
  return [draft, change] as const
}

/** The draft without these vegetables. */
export function without<T>(draft: Draft<T>, ids: Iterable<number>): Draft<T> {
  const next = { ...draft }
  for (const id of ids) delete next[id]
  return next
}
