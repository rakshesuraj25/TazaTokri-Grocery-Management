import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import i18n from '@/i18n'
import { useAuthStore } from '@/features/auth/store'
import { assistantApi } from '@/features/assistant/api'
import { AssistantHost } from '@/features/assistant/components/AssistantHost'
import { AssistantPanel } from '@/features/assistant/components/AssistantPanel'
import { ProductHealthCard } from '@/features/assistant/components/ProductHealthCard'
import { StaffTomato } from '@/features/assistant/components/TomatoButton'
import { openAssistant } from '@/features/assistant/hooks'
import { catalogApi } from '@/features/catalog/api'
import { ApiRequestError } from '@/lib/api'
import type { PublicVegetable } from '@/features/catalog/types'

function renderWithClient(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function signIn(role: 'CUSTOMER' | 'OWNER') {
  useAuthStore.setState({
    user: { userId: 10, fullName: 'Test Customer A', phone: '9000000001', roles: [role] },
    activeRole: role,
    isHydrated: true,
  })
}

const tomato: PublicVegetable = {
  id: 1,
  nameEn: 'Tomato',
  nameMr: 'टोमॅटो',
  nameHi: 'टमाटर',
  category: 'Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40',
  inStock: true,
  availableStock: '50',
  options: [{ unitId: 11, label: '1 kg', quantityInBaseUnit: '1', price: '40', defaultOption: true }],
}

describe('Assistant (5.7–5.11)', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage('en')
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([tomato])
  })

  it('stays hidden while the assistant is switched off', async () => {
    signIn('CUSTOMER')
    const status = vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: false, role: 'CUSTOMER', remainingToday: 0 })
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    await waitFor(() => expect(status).toHaveBeenCalled())
    expect(screen.queryByTestId('assistant-open')).not.toBeInTheDocument()
  })

  it('asks in the current language with the active role and shows the answer', async () => {
    signIn('OWNER')
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 200 })
    const ask = vi
      .spyOn(assistantApi, 'ask')
      .mockResolvedValue({ text: 'Sales today are ₹4,200.', tools: ['today_summary'], basket: null, remainingToday: 199 })
    await i18n.changeLanguage('mr')
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    fireEvent.click(await screen.findByTestId('assistant-open'))
    expect(await screen.findByTestId('assistant-suggestions')).toHaveTextContent('आज विक्री कशी आहे?')
    fireEvent.change(screen.getByTestId('assistant-input'), { target: { value: 'आज विक्री?' } })
    fireEvent.click(screen.getByTestId('assistant-send'))
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('Sales today are ₹4,200.')
    expect(ask).toHaveBeenCalledWith({ question: 'आज विक्री?', lang: 'mr', role: 'OWNER', history: [] })
    expect(screen.getByTestId('assistant-remaining')).toHaveTextContent('199')
  })

  it('offers the next questions after every answer, and asks one with a tap', async () => {
    signIn('OWNER')
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 200 })
    const answer = { text: 'Good.', tools: [], basket: null, remainingToday: 199 }
    const ask = vi
      .spyOn(assistantApi, 'ask')
      .mockResolvedValueOnce({ ...answer, next: ['How was yesterday?', 'What sold most?'] })
      .mockResolvedValueOnce(answer)
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    fireEvent.click(await screen.findByTestId('assistant-open'))
    fireEvent.click(await screen.findByRole('button', { name: 'How are sales today?' }))
    expect(within(await screen.findByTestId('assistant-next')).getAllByRole('button')).toHaveLength(2)

    fireEvent.click(screen.getByRole('button', { name: 'How was yesterday?' }))
    await waitFor(() => expect(screen.getAllByTestId('assistant-answer')).toHaveLength(2))
    expect(ask).toHaveBeenLastCalledWith(expect.objectContaining({ question: 'How was yesterday?' }))
    // The AI gave no ideas this time: the usual questions, without the one that was asked already.
    const next = screen.getByTestId('assistant-next')
    expect(next).toHaveTextContent('Make all leafy vegetables ₹2 dearer')
    expect(next).not.toHaveTextContent('How are sales today?')
  })

  it('offers to check a shopping list and add it to the basket', async () => {
    signIn('CUSTOMER')
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'CUSTOMER', remainingToday: 20 })
    vi.spyOn(assistantApi, 'ask').mockResolvedValue({
      text: 'Please check the list and tap the button.',
      tools: ['read_shopping_list'],
      basket: [{ text: '1 kg tomato', vegetableId: 1, quantity: '1', unit: 'KG', quantityGiven: true, confidence: 'HIGH' }],
      remainingToday: 19,
    })
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    fireEvent.click(await screen.findByTestId('assistant-open'))
    fireEvent.change(screen.getByTestId('assistant-input'), { target: { value: '1 kg tomato' } })
    fireEvent.click(screen.getByTestId('assistant-send'))
    fireEvent.click(await screen.findByTestId('assistant-basket'))
    // The existing list check opens straight on the review step; nothing is added until the customer confirms.
    expect(await screen.findByText('Tomato')).toBeInTheDocument()
  })

  it('shows an error from the server as an answer', async () => {
    signIn('CUSTOMER')
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'CUSTOMER', remainingToday: 20 })
    vi.spyOn(assistantApi, 'ask').mockRejectedValue(new Error("Today's question limit is used up."))
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    fireEvent.click(await screen.findByTestId('assistant-open'))
    fireEvent.change(screen.getByTestId('assistant-input'), { target: { value: 'hi' } })
    fireEvent.click(screen.getByTestId('assistant-send'))
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('limit')
  })

  it('explains an AI failure in the chosen language and keeps the question', async () => {
    signIn('OWNER')
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 200 })
    const ask = vi.spyOn(assistantApi, 'ask').mockRejectedValue(
      new ApiRequestError({ status: 400, message: 'English text', code: 'ASSISTANT_DAILY_LIMIT' }),
    )
    await i18n.changeLanguage('mr')
    renderWithClient(
      <>
        <StaffTomato />
        <AssistantPanel />
      </>,
    )
    fireEvent.click(await screen.findByTestId('assistant-open'))
    fireEvent.change(screen.getByTestId('assistant-input'), { target: { value: 'आज विक्री?' } })
    fireEvent.click(screen.getByTestId('assistant-send'))
    expect(await screen.findByTestId('assistant-answer')).toHaveTextContent('आजची मोफत मर्यादा संपली')
    expect(screen.getByTestId('assistant-input')).toHaveValue('आज विक्री?')
    // Asking again starts clean: the failed question is not repeated in the history.
    fireEvent.click(screen.getByTestId('assistant-send'))
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(2))
    expect(ask).toHaveBeenLastCalledWith({ question: 'आज विक्री?', lang: 'mr', role: 'OWNER', history: [] })
  })

  it("shows the month's AI note and writes it on request", async () => {
    signIn('OWNER')
    vi.spyOn(assistantApi, 'productHealth').mockResolvedValue({
      month: '2026-11', lang: 'en', body: null, createdAt: null, enabled: true,
    })
    const write = vi.spyOn(assistantApi, 'writeProductHealth').mockResolvedValue({
      month: '2026-11', lang: 'en', body: 'Needs attention:\n- Methi was switched off 4 days.', createdAt: '2026-12-01T07:00:00', enabled: true,
    })
    renderWithClient(<ProductHealthCard month="2026-11" />)
    fireEvent.click(await screen.findByTestId('product-health-write'))
    expect(await screen.findByTestId('product-health-body')).toHaveTextContent('Methi was switched off 4 days.')
    expect(write).toHaveBeenCalledWith('2026-11', 'en')
  })

  it('hides the note card when the assistant is off and no note exists', async () => {
    signIn('OWNER')
    const get = vi.spyOn(assistantApi, 'productHealth').mockResolvedValue({
      month: '2026-11', lang: 'en', body: null, createdAt: null, enabled: false,
    })
    renderWithClient(<ProductHealthCard month="2026-11" />)
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(screen.queryByTestId('product-health')).not.toBeInTheDocument()
  })
})

describe('Asking from another place, and answers that fill something in', () => {
  const prices = [
    { vegetableId: 3, name: 'Fresh Coriander', unit: 'BUNCH', now: 15, price: 17 },
    { vegetableId: 5, name: 'Spinach', unit: 'BUNCH', now: 12, price: 14 },
  ]
  const Where = () => {
    const { pathname, search, state } = useLocation()
    return <p data-testid="where">{pathname + search + JSON.stringify(state)}</p>
  }

  beforeEach(async () => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    await i18n.changeLanguage('en')
    signIn('OWNER')
    vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([tomato])
    vi.spyOn(assistantApi, 'status').mockResolvedValue({ enabled: true, role: 'OWNER', remainingToday: 200 })
  })

  it('opens with a question that is asked at once, also the first time', async () => {
    // New browsers give a promise back here; that once broke the whole window.
    const scroll = vi.fn(() => Promise.resolve())
    Element.prototype.scrollIntoView = scroll
    const ask = vi
      .spyOn(assistantApi, 'ask')
      .mockResolvedValue({ text: 'Set ₹48: it costs you ₹40.', tools: [], basket: null, remainingToday: 199 })
    renderWithClient(<AssistantHost />)
    act(() => openAssistant('What price should I set for Onion, and why?'))
    expect(await screen.findByText('Set ₹48: it costs you ₹40.')).toBeInTheDocument()
    expect(scroll).toHaveBeenCalled()

    act(() => openAssistant('And for Tomato?'))
    await waitFor(() => expect(ask).toHaveBeenCalledTimes(2))
    expect(ask.mock.calls.map(([body]) => body.question)).toEqual([
      'What price should I set for Onion, and why?',
      'And for Tomato?',
    ])
    Reflect.deleteProperty(Element.prototype, 'scrollIntoView')
  })

  it('hands new prices over to the page where they are checked and saved', async () => {
    vi.spyOn(assistantApi, 'ask').mockResolvedValue({
      text: 'Two new prices are ready. They are not saved yet.',
      tools: ['prepare_prices'],
      basket: null,
      prices,
      remainingToday: 199,
    })
    renderWithClient(
      <>
        <AssistantPanel startOpen startWith="Make all leafy vegetables ₹2 dearer" />
        <Where />
      </>,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'Check 2 new prices and save' }))
    expect(screen.getByTestId('where')).toHaveTextContent(
      `/staff/quick-entry?for=prices${JSON.stringify({ prices })}`,
    )
  })

  it('writes a spoken question into the box, to be read before it is sent', async () => {
    let service: { onresult?: (event: unknown) => void; onend?: () => void } = {}
    vi.stubGlobal(
      'SpeechRecognition',
      class {
        constructor() {
          service = this as typeof service
        }
        start() {}
        stop() {}
        abort() {}
      },
    )
    const ask = vi.spyOn(assistantApi, 'ask')
    renderWithClient(<AssistantPanel startOpen />)
    fireEvent.click(await screen.findByTestId('assistant-speak'))
    act(() => {
      service.onresult?.({ results: [Object.assign([{ transcript: 'How are sales' }], { isFinal: true })] })
      service.onend?.()
    })
    expect(screen.getByRole('textbox')).toHaveValue('How are sales')
    expect(ask).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})
