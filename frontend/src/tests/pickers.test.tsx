import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DatePicker, DateRangePicker } from '@/components/DatePicker'
import { VegetableSelect } from '@/components/VegetableSelect'
import i18n from '@/i18n'

const VEGETABLES = [
  { id: 1, nameEn: 'Tomato', nameMr: 'टोमॅटो', nameHi: 'टमाटर' },
  { id: 2, nameEn: 'Onion (Kanda)', nameMr: 'कांदा', nameHi: 'प्याज' },
  { id: 3, nameEn: 'Okra (Bhendi)', nameMr: 'भेंडी', nameHi: 'भिंडी' },
]

beforeEach(() => i18n.changeLanguage('en'))

describe('VegetableSelect', () => {
  function Form({ onSubmit = () => {} }: { onSubmit?: () => void }) {
    const [value, setValue] = useState('')
    return (
      <form onSubmit={onSubmit}>
        <VegetableSelect
          label="Vegetable"
          vegetables={VEGETABLES}
          value={value}
          onChange={setValue}
          hint={() => 'kg'}
        />
      </form>
    )
  }

  it('finds a vegetable by its name in another language', async () => {
    const user = userEvent.setup()
    render(<Form />)
    await user.click(screen.getByRole('combobox', { name: 'Vegetable' }))
    expect(screen.getAllByRole('option')).toHaveLength(3)
    await user.keyboard('भेंडी')
    expect(screen.getAllByRole('option')).toHaveLength(1)
    await user.click(screen.getByRole('option', { name: /Okra/ }))
    expect(screen.getByRole('combobox', { name: 'Vegetable: Okra (Bhendi)' })).toBeVisible()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('works with the keyboard and never sends the form behind it', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn()
    render(<Form onSubmit={onSubmit} />)
    await user.click(screen.getByRole('combobox', { name: 'Vegetable' }))
    await user.keyboard('zzzz{Enter}')
    expect(screen.getByRole('status')).toBeVisible()
    await user.clear(screen.getByRole('searchbox'))
    await user.keyboard('{ArrowDown}{Enter}')
    expect(screen.getByRole('combobox', { name: 'Vegetable: Onion (Kanda)' })).toBeVisible()
    expect(onSubmit).not.toHaveBeenCalled()
  })
})

describe('DatePicker', () => {
  it('chooses a day, and not one after the last day allowed', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<DatePicker label="Day" value="2026-12-16" max="2026-12-20" onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: 'Day: 16 Dec 2026' }))
    expect(screen.getByRole('button', { name: '21 Dec 2026' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Month after' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Month before' }))
    await user.click(screen.getByRole('button', { name: '30 Nov 2026' }))
    expect(onChange).toHaveBeenCalledWith('2026-11-30')
  })

  it('goes one day back or on with the arrows', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DatePicker withSteps label="Day" value="2027-01-01" max="2027-01-01" onChange={onChange} />,
    )
    expect(screen.getByRole('button', { name: 'Day after' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Day before' }))
    expect(onChange).toHaveBeenCalledWith('2026-12-31')
  })

  it('shows the month and the days in Marathi', async () => {
    await i18n.changeLanguage('mr')
    const user = userEvent.setup()
    render(<DatePicker label="दिवस" value="2026-12-16" onChange={() => {}} />)
    await user.click(screen.getByRole('button', { name: /दिवस/ }))
    expect(screen.getByText(/डिसेंबर/, { selector: 'p' })).toBeVisible()
    expect(screen.getByText('रवि')).toBeInTheDocument()
  })
})

describe('DateRangePicker', () => {
  it('takes the two days in any order', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <DateRangePicker label="Period" from="2026-12-01" to="2026-12-16" onChange={onChange} />,
    )
    await user.click(screen.getByRole('button', { name: /^Period/ }))
    await user.click(screen.getByRole('button', { name: '20 Dec 2026' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('status')).toHaveTextContent('Now tap the last day')
    await user.click(screen.getByRole('button', { name: '05 Dec 2026' }))
    expect(onChange).toHaveBeenCalledWith('2026-12-05', '2026-12-20')
  })
})
