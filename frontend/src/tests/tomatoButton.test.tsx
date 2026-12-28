import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assistantApi } from '@/features/assistant/api'
import { ShopTomato, StaffTomato } from '@/features/assistant/components/TomatoButton'
import { OPEN_ASSISTANT, useTalking } from '@/features/assistant/hooks'
import { useAuthStore } from '@/features/auth/store'
import { useCookTimers } from '@/features/chef/cookTimer'
import i18n from '@/i18n'

function Where() {
  const { pathname, search } = useLocation()
  return <p data-testid="where">{pathname + search}</p>
}
const show = (button: React.ReactNode, at: string) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter initialEntries={[at]}>
        <Toaster />
        <Where />
        {button}
      </MemoryRouter>
    </QueryClientProvider>,
  )
const assistantIs = (enabled: boolean) =>
  vi.spyOn(assistantApi, 'status').mockResolvedValue({
    enabled,
    role: 'OWNER',
    remainingToday: 100,
  })
const signIn = (role: 'CUSTOMER' | 'OWNER') =>
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Sample Person', phone: '9000000001', roles: [role] },
    activeRole: role,
    isHydrated: true,
  })
const onAsk = vi.fn()

beforeEach(async () => {
  vi.restoreAllMocks()
  onAsk.mockReset()
  localStorage.clear()
  await i18n.changeLanguage('en')
  useAuthStore.setState({ user: null, activeRole: null, isHydrated: true })
  useCookTimers.setState({ timers: [] })
  useTalking.setState({ isTalking: false })
  window.addEventListener(OPEN_ASSISTANT, onAsk)
})
afterEach(() => window.removeEventListener(OPEN_ASSISTANT, onAsk))

describe('the tomato at the bottom right', () => {
  it('opens TazaTokri AI for the owner and the staff', async () => {
    signIn('OWNER')
    assistantIs(true)
    show(<StaffTomato />, '/staff/dashboard')
    const tomato = await screen.findByRole('button', { name: 'TazaTokri AI' })
    fireEvent.click(tomato)
    expect(onAsk).toHaveBeenCalledTimes(1)
  })

  it('makes room while a vegetable speaks in its corner', async () => {
    signIn('OWNER')
    assistantIs(true)
    show(<StaffTomato />, '/staff/dashboard')
    const tomato = await screen.findByTestId('assistant-open')
    expect(tomato).not.toHaveClass('invisible')
    act(() => useTalking.setState({ isTalking: true }))
    expect(tomato).toHaveClass('invisible')
  })

  it('is not there when the assistant is switched off', async () => {
    signIn('OWNER')
    const status = assistantIs(false)
    show(<StaffTomato />, '/staff/dashboard')
    await waitFor(() => expect(status).toHaveBeenCalled())
    expect(screen.queryByTestId('assistant-open')).toBeNull()
  })

  it('is TazaTokri Chef for everybody in the shop', () => {
    show(<ShopTomato />, '/shop')
    fireEvent.click(screen.getByRole('button', { name: 'TazaTokri Chef' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/shop?chef=1')
    expect(onAsk).not.toHaveBeenCalled()
  })

  it('leads to the shop from another page, and stays away from the checkout', () => {
    const { unmount } = show(<ShopTomato />, '/shop/orders')
    fireEvent.click(screen.getByTestId('chef-open'))
    expect(screen.getByTestId('where')).toHaveTextContent('/shop?chef=1')
    unmount()
    show(<ShopTomato />, '/shop/checkout')
    expect(screen.queryByTestId('chef-open')).toBeNull()
  })

  it.each([
    ['choose-assistant', 1, '/shop'],
    ['choose-chef', 0, '/shop?chef=1'],
  ])('lets the owner choose in the shop: %s', async (choice, asked, where) => {
    signIn('OWNER')
    assistantIs(true)
    show(<ShopTomato />, '/shop')
    fireEvent.keyDown(await screen.findByTestId('assistant-open'), { key: 'Enter' })
    fireEvent.click(await screen.findByTestId(choice))
    expect(onAsk).toHaveBeenCalledTimes(asked)
    expect(screen.getByTestId('where').textContent).toBe(where)
  })
})

describe('the clock of the kitchen', () => {
  const timer = (seconds: number) => ({
    dish: 'batata-bhaji',
    step: 0,
    minutes: 14,
    endsAt: Date.now() + seconds * 1000,
  })

  it('runs on the tomato, which leads back to the recipe', async () => {
    useCookTimers.setState({ timers: [timer(125)] })
    show(<ShopTomato />, '/shop')
    const tomato = screen.getByTestId('chef-open')
    await waitFor(() => expect(tomato).toHaveTextContent(/^2:0\d$/))
    fireEvent.click(tomato)
    expect(screen.getByTestId('where')).toHaveTextContent('/shop?cook=batata-bhaji')
  })

  it('rings when the step is done, once, and forgets it', async () => {
    useCookTimers.setState({ timers: [timer(-1)] })
    show(<ShopTomato />, '/shop')
    expect(await screen.findByText('Batata bhaji: step 1 is done')).toBeInTheDocument()
    expect(useCookTimers.getState().timers).toEqual([])
    expect(screen.getByTestId('chef-open')).toHaveTextContent('TazaTokri Chef')
    fireEvent.click(screen.getByRole('button', { name: 'How to cook it' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/shop?cook=batata-bhaji')
  })

  it('does not ring for a dish that is not on the menu any more', async () => {
    useCookTimers.setState({ timers: [{ ...timer(-1), dish: 'gone' }] })
    show(<ShopTomato />, '/shop')
    await waitFor(() => expect(useCookTimers.getState().timers).toEqual([]))
    expect(screen.queryByText(/is done/)).toBeNull()
  })
})
