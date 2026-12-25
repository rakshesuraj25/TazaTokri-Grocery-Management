import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import '@/i18n'
import { AssistantPanel } from '@/features/assistant/components/AssistantPanel'
import { useAuthStore } from '@/features/auth/store'
import { InvoiceScannerCard } from '@/features/purchase/components/InvoiceScannerCard'
import { MorningMessageCard } from '@/features/report/components/MorningMessageCard'
import { api } from '@/lib/api'
import * as crop from '@/lib/cropPhoto'

function show(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

const veg = (id: number, nameEn: string, unit = 'KG') => ({
  vegetableId: id,
  nameEn,
  nameMr: null,
  nameHi: null,
  unit,
})

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:photo')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.restoreAllMocks())

describe('bill photo', () => {
  const line = (over: object) => ({
    rawItemName: 'Onion',
    vegetableId: 1,
    matchedVegetableName: 'Onion',
    baseUnit: 'KG',
    quantity: 10,
    rawUnit: 'KG',
    ratePerUnit: 22,
    extractedLineTotal: 220,
    calculatedLineTotal: 220,
    lineTotalMismatch: false,
    matched: true,
    confidence: 'HIGH',
    unclear: false,
    ...over,
  })
  const vegetables = [{ id: 1, nameEn: 'Onion', baseUnit: 'KG' }] as never

  it('keeps the photo box off until the owner switches photo reading on', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ billPhotos: false, maxUploadBytes: 1 })
    show(<InvoiceScannerCard vegetables={vegetables} onApplyToForm={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Scan or paste a bill' }))
    expect((screen.getByLabelText('Photo of the bill') as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByText(/switched off now/)).toBeTruthy()
  })

  it('sends only the part inside the box and marks the unclear line', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ billPhotos: true, maxUploadBytes: 1 })
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      supplierName: null,
      matchedSupplierId: null,
      invoiceDate: null,
      invoiceNumber: null,
      transportCost: 0,
      invoiceGrandTotal: null,
      calculatedGrandTotal: 220,
      totalMismatch: false,
      warnings: [],
      items: [line({}), line({ rawItemName: 'Onion red', ratePerUnit: 0, unclear: true })],
    })
    const cut = new Blob(['cut'], { type: 'image/jpeg' })
    const cropPhoto = vi.spyOn(crop, 'cropPhoto').mockResolvedValue(cut)
    const whole = new File(['whole bill with names'], 'IMG_ravi.jpg', { type: 'image/jpeg' })

    show(<InvoiceScannerCard vegetables={vegetables} onApplyToForm={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Scan or paste a bill' }))
    const input = screen.getByLabelText('Photo of the bill') as HTMLInputElement
    await waitFor(() => expect(input.disabled).toBe(false))
    fireEvent.change(input, { target: { files: [whole] } })
    const img = await screen.findByAltText('The bill photo you chose')
    Object.defineProperty(img, 'naturalWidth', { value: 1000 })
    fireEvent.keyDown(screen.getByRole('button', { name: 'Top left corner of the box' }), {
      key: 'ArrowDown',
    })
    const read = screen.getByRole('button', { name: 'Read the bill' }) as HTMLButtonElement
    expect(read.disabled).toBe(true) // until the person says the box is right
    fireEvent.click(screen.getByRole('checkbox'))
    fireEvent.click(read)

    await screen.findByText('Check this line')
    expect(cropPhoto.mock.calls[0][1].top).toBeCloseTo(0.27)
    const [path, body] = post.mock.calls[0] as [string, FormData]
    expect(path).toBe('/api/ai/bill-photo/read')
    const sent = body.get('photo') as File
    expect(sent.name).toBe('bill.jpg')
    expect(sent.size).toBe(cut.size)

    // A rate that could not be read is left empty, and filling it in clears the mark.
    const rate = screen.getByLabelText('Rate for Onion red') as HTMLInputElement
    expect(rate.value).toBe('')
    fireEvent.change(rate, { target: { value: '24' } })
    expect(screen.queryByText('Check this line')).toBeNull()
  })
})

describe('morning message', () => {
  const facts = {
    date: '2026-12-26',
    madeAt: '2026-12-26T07:00:00',
    buyCount: 8,
    urgentCount: 1,
    buyTotal: 1450,
    buy: [{ ...veg(1, 'Tomato'), qty: 8, urgent: true }],
    spoilCount: 1,
    spoilValue: 80,
    maySpoil: [{ ...veg(2, 'Methi', 'BUNCH'), qty: 6, urgent: false }],
    belowCostCount: 0,
    belowCost: [],
    riderCash: 1250,
  }

  it('shows our numbers, with the AI sentences above them', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ facts, text: 'Buy tomatoes first.' })
    show(<MorningMessageCard />)
    const card = await screen.findByTestId('morning-message')
    expect(screen.getByTestId('morning-text').textContent).toBe('Buy tomatoes first.')
    expect(card.textContent).toContain('7:00')
    expect(card.textContent).toContain('8 vegetables')
    expect(card.textContent).toMatch(/Tomato 8\skg, 7 more/)
    expect(card.textContent).toContain('1,250')
  })

  it('still shows the numbers when the AI wrote nothing', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ facts, text: null })
    show(<MorningMessageCard />)
    await screen.findByTestId('morning-message')
    expect(screen.queryByTestId('morning-text')).toBeNull()
  })
})

describe('assistant', () => {
  function Where() {
    const l = useLocation()
    return <pre data-testid="where">{JSON.stringify([l.pathname, l.state])}</pre>
  }

  it('opens a filled purchase form without saving, and names the guide part it used', async () => {
    useAuthStore.setState({ user: { id: 1 } as never, activeRole: 'OWNER' })
    vi.spyOn(api, 'get').mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 9 })
    const post = vi.spyOn(api, 'post').mockResolvedValue({
      text: 'Your form is ready.',
      tools: ['prepare_purchase'],
      basket: null,
      sources: ['Decide what to buy tomorrow'],
      forms: [
        {
          supplierId: 5,
          supplierName: 'Mandi One',
          items: [{ vegetableId: 1, name: 'Onion', unit: 'KG', quantity: '9.500', rate: 20 }],
          estimatedTotal: 190,
        },
      ],
      remainingToday: 8,
    })
    show(
      <>
        <AssistantPanel startOpen />
        <Routes>
          <Route path="*" element={<Where />} />
        </Routes>
      </>,
    )
    fireEvent.click(await screen.findByRole('button', { name: "Make tomorrow's buy list" }))
    const open = await screen.findByTestId('assistant-form')
    expect(open.textContent).toContain('Mandi One (1 vegetable)')
    expect(screen.getByTestId('assistant-sources').textContent).toContain(
      'Decide what to buy tomorrow',
    )
    fireEvent.click(open)
    expect(JSON.parse(screen.getByTestId('where').textContent!)).toEqual([
      '/staff/purchases/new',
      {
        buyListPrefill: {
          supplierId: 5,
          items: [{ vegetableId: 1, quantity: '9.5', ratePerUnit: '20' }],
        },
      },
    ])
    expect(post).toHaveBeenCalledTimes(1) // only the question; nothing was saved
  })
})
