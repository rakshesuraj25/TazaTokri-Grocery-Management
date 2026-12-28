import { useEffect, useState } from 'react'

const LETTER_MS = 24

/**
 * The first part of a text, a little more every few milliseconds, as if somebody were writing it. A long text takes
 * bigger steps, so it is never longer on its way than `mostMs`. Letters are whole signs: a Marathi vowel never stands
 * alone. Who asked their device for less movement gets the whole text at once.
 */
export function useTyped(
  text: string,
  { isOn = true, mostMs = 4000 }: { isOn?: boolean; mostMs?: number } = {},
): { shown: string; isDone: boolean } {
  const [state, setState] = useState({ text, count: 0 })
  // Another text starts again from its first letter.
  const count = state.text === text ? state.count : 0
  const letters = splitLetters(text)
  const step = Math.max(1, Math.ceil((letters.length * LETTER_MS) / mostMs))
  const isStill =
    !isOn ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const isDone = isStill || count >= letters.length

  useEffect(() => {
    if (isDone) return
    const timer = window.setTimeout(() => setState({ text, count: count + step }), LETTER_MS)
    return () => window.clearTimeout(timer)
  }, [text, count, step, isDone])

  return { shown: isDone ? text : letters.slice(0, count).join(''), isDone }
}

function splitLetters(text: string): string[] {
  if (typeof Intl.Segmenter !== 'function') return Array.from(text)
  return Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
}
