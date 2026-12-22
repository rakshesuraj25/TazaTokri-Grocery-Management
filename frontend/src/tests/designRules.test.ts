import { afterEach, describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import { formatMoney, formatPrice } from '@/lib/money'
import { formatDays, formatQtyWithUnit } from '@/lib/i18nFormatters'
import { getThemePreference, resolveTheme, setThemePreference } from '@/lib/theme'

const t = ((key: string, opts?: { defaultValue?: string }) =>
  ({ 'units.KG': 'kg', 'units.BUNCH': 'bunch' } as Record<string, string>)[key] ??
  opts?.defaultValue ??
  key) as unknown as TFunction

describe('Phase 3.1 design rules', () => {
  afterEach(() => {
    setThemePreference('system')
    document.documentElement.classList.remove('dark')
  })

  it('customers see ₹15, with paise only when they are not zero', () => {
    expect(formatPrice(15)).toBe('₹15')
    expect(formatPrice('15.00')).toBe('₹15')
    expect(formatPrice('15.5')).toBe('₹15.50')
    expect(formatPrice(1234)).toBe('₹1,234')
    expect(formatPrice(null)).toBe('₹0')
  })

  it('bills and reports keep two decimals', () => {
    expect(formatMoney(15)).toBe('₹15.00')
    expect(formatMoney('1234.5')).toBe('₹1,234.50')
  })

  it('forecast days are whole numbers and units are translated, not codes', () => {
    expect(formatDays('2545.5')).toBe('2546')
    expect(formatDays(null)).toBe('')
    expect(formatQtyWithUnit('1.571', 'KG', t, 1)).toBe('1.6\u00A0kg')
    expect(formatQtyWithUnit('469', 'BUNCH', t)).toBe('469\u00A0bunch')
  })

  it('theme follows the device by default and remembers a manual choice', () => {
    expect(getThemePreference()).toBe('system')
    setThemePreference('dark')
    expect(getThemePreference()).toBe('dark')
    expect(resolveTheme('dark')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    setThemePreference('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    setThemePreference('system')
    expect(getThemePreference()).toBe('system')
  })
})
