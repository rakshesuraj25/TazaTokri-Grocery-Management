import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FilterChips, SearchBox } from '@/components/Filters'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { Stepper } from '@/components/Stepper'
import { PriceLine } from '@/features/catalog/components/PriceLine'
import { vegetableImageSizes } from '@/features/catalog/vegetableImages'
import i18n from '@/i18n'
import { fmtDate, fmtDateTime } from '@/lib/dates'
import { formatClock } from '@/lib/i18nFormatters'

describe('Shared screen pieces', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })

  it('search box reports typing and clears with its button', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<SearchBox value="tom" onChange={onChange} placeholder="Search vegetables" />)
    await user.type(screen.getByRole('searchbox', { name: 'Search vegetables' }), 'a')
    expect(onChange).toHaveBeenLastCalledWith('toma')
    await user.click(screen.getByRole('button', { name: i18n.t('common.clear') }))
    expect(onChange).toHaveBeenLastCalledWith('')
  })

  it('filter chips say which one is on', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <FilterChips
        label="Status"
        value="NEW"
        onChange={onChange}
        options={[
          { value: 'NEW', label: 'New', count: 3 },
          { value: 'DONE', label: 'Done' },
        ]}
      />,
    )
    expect(screen.getByRole('button', { name: 'New (3)' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Done' }))
    expect(onChange).toHaveBeenCalledWith('DONE')
  })

  it('the language choice is one short list on a very small screen', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(max-width: 359px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<LanguageSwitcher />)
    vi.unstubAllGlobals()
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByRole('combobox', { name: 'Language' }), 'मराठी')
    expect(i18n.language).toBe('mr')
  })

  it('stepper stops at the stock limit', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Stepper count={2} onChange={onChange} canIncrease={false} />)
    expect(screen.getByRole('button', { name: i18n.t('common.increase') })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: i18n.t('common.decrease') }))
    expect(onChange).toHaveBeenCalledWith(1)
  })

  it('a price can only be pressed by someone who may change it', () => {
    const { rerender } = render(<PriceLine name="Tomato" price="40.00" unitLabel="kg" />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    rerender(<PriceLine name="Tomato" price="40.00" unitLabel="kg" onEdit={() => {}} />)
    expect(screen.getByRole('button', { name: /tomato/i })).toBeInTheDocument()
  })

  it('writes the time of day the way each language says it', () => {
    expect(formatClock('18:00', i18n.getFixedT('en'))).toBe('6 PM')
    expect(formatClock('07:30', i18n.getFixedT('en'))).toBe('7:30 AM')
    expect(formatClock('18:00', i18n.getFixedT('mr'))).toContain('संध्याकाळी')
    expect(formatClock('18:00', i18n.getFixedT('hi'))).toContain('शाम')
  })

  it.each(['mr', 'hi'])('uses the same digits in dates as in prices (%s)', async (lang) => {
    await i18n.changeLanguage(lang)
    expect(fmtDate('2026-12-24')).toContain('24')
    expect(fmtDateTime('2026-12-24T10:15:00')).not.toMatch(/[०-९]/)
  })

  it('offers phone-size photos for our own pictures only', () => {
    expect(vegetableImageSizes('https://example.test/tomato.jpg')).toBeUndefined()
    expect(vegetableImageSizes('/vegetables/tomato.jpg')).toContain(
      '/vegetables/small/tomato.jpg 400w',
    )
  })
})
