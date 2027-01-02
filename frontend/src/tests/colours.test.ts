import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync('src/styles/globals.css', 'utf8').replace(/\r\n/g, '\n')

type Colours = Record<string, string>

function coloursOf(selector: string): Colours {
  const start = css.indexOf(`\n${selector}`)
  expect(start, `${selector} in globals.css`).toBeGreaterThan(0)
  const block = css.slice(css.indexOf('{', start), css.indexOf('\n}', start))
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6});/gi)].map((m) => [m[1], m[2]]),
  )
}

function brightness(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [light, dark] = [brightness(a), brightness(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

const light = coloursOf(':root {')
const dark = { ...light, ...coloursOf('.dark {') }
const THEMES: [string, Colours][] = [
  ['light', light],
  ['dark', dark],
  ['the leaf bars', { ...light, ...coloursOf('.on-leaf {') }],
  [
    'the leaf bars at night',
    { ...dark, ...coloursOf('.dark .on-leaf {') },
  ],
]

/** A text colour and the backgrounds it is used on. */
const TEXT_ON: [string, string[]][] = [
  ['foreground', ['background', 'card', 'surface-subtle', 'muted']],
  ['muted-foreground', ['background', 'card', 'surface-subtle', 'muted']],
  ['primary', ['background', 'card', 'sage']],
  ['primary-foreground', ['primary']],
  ['secondary-foreground', ['secondary']],
  ['accent-foreground', ['accent']],
  ['tomato', ['background', 'card', 'surface-subtle', 'tomato-light']],
  ['destructive', ['background', 'card', 'surface-subtle', 'tomato-light']],
  ['destructive-foreground', ['destructive']],
  ['turmeric-foreground', ['turmeric-light']],
  ['brinjal-foreground', ['brinjal-light']],
  ['soil-foreground', ['soil-light']],
  ['water-foreground', ['water-light']],
  ['warning', ['card']],
  ['success', ['card']],
]

describe('text colours', () => {
  it.each(THEMES)('are easy to read on their backgrounds (4.5:1): %s', (_, colours) => {
    const hard = TEXT_ON.flatMap(([text, backgrounds]) =>
      backgrounds.flatMap((background) => {
        const ratio = contrast(colours[text], colours[background])
        return ratio < 4.5 ? [`${text} on ${background}: ${ratio.toFixed(2)}`] : []
      }),
    )
    expect(hard).toEqual([])
  })

  it.each(THEMES)('are easy to read on the strong yellow sign: %s', (theme, colours) => {
    const isNight = theme === 'dark' || theme.endsWith('at night')
    const text = isNight ? 'turmeric-light' : 'turmeric-foreground'
    expect(contrast(colours[text], colours.turmeric)).toBeGreaterThan(4.5)
  })

  it.each(THEMES)('are easy to read in the short messages: %s', (_, colours) => {
    const start = css.indexOf('[data-sonner-toaster]')
    const block = css.slice(start, css.indexOf('\n}', start))
    const colourOf = (part: string) =>
      colours[block.match(new RegExp(`--${part}: var\\(--([\\w-]+)\\)`))?.[1] ?? '']
    for (const kind of ['normal', 'success', 'error', 'warning', 'info']) {
      expect(contrast(colourOf(`${kind}-text`), colourOf(`${kind}-bg`)), kind).toBeGreaterThan(4.5)
    }
  })
})
