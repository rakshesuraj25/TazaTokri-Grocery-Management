import { beforeEach, describe, expect, it } from 'vitest'
import { translatePackLabel } from '@/lib/i18nFormatters'
import i18n from '@/i18n'

beforeEach(async () => {
  await i18n.changeLanguage('en')
})

describe('translatePackLabel', () => {
  it('shows simple pack labels in the chosen language', async () => {
    await i18n.changeLanguage('mr')
    expect(translatePackLabel('1kg', i18n.t)).toBe('1\u00A0किग्रॅ')
    expect(translatePackLabel('500 g', i18n.t)).toBe('500\u00A0ग्रॅम')
    await i18n.changeLanguage('hi')
    expect(translatePackLabel('2 bunch', i18n.t)).toBe(`2\u00A0${i18n.t('units.BUNCH')}`)
  })

  it('keeps English labels exactly as the owner typed them', () => {
    expect(translatePackLabel('1kg', i18n.t)).toBe('1kg')
    expect(translatePackLabel('1 piece', i18n.t)).toBe('1 piece')
  })

  it('keeps labels the owner typed freely', () => {
    expect(translatePackLabel('Small bag', i18n.t)).toBe('Small bag')
    expect(translatePackLabel('1 dozen', i18n.t)).toBe('1 dozen')
    expect(translatePackLabel('', i18n.t)).toBe('')
  })
})

describe('counter wording', () => {
  it('says "1 item" for one and "2 items" for more', () => {
    expect(i18n.t('staff.sale.itemsCount', { count: 1 })).toBe('1 item')
    expect(i18n.t('staff.sale.itemsCount', { count: 2 })).toBe('2 items')
  })

  it('has Marathi and Hindi words for the cash and shortcut labels', async () => {
    for (const lang of ['mr', 'hi']) {
      await i18n.changeLanguage(lang)
      for (const key of ['exactCash', 'shortcuts.title', 'shortcuts.search', 'shortcuts.payment']) {
        const text = i18n.t(`staff.sale.${key}`)
        expect(text).not.toBe(`staff.sale.${key}`)
        expect(text).not.toMatch(/^(Exact|Shortcuts|search|payment)$/)
      }
    }
  })
})
