import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import i18n from '@/i18n'
import { ThemeSwitcher } from '@/components/ThemeSwitcher'
import { CustomerAccountOnly } from '@/features/auth/components/CustomerAccountOnly'
import { GreetingBand } from '@/features/auth/components/Greeting'
import { WorkHomeLink } from '@/features/auth/components/WorkHomeLink'
import { greetingFor } from '@/features/auth/greeting'
import { accountApi } from '@/features/auth/api'
import { OwnerName } from '@/features/auth/components/OwnerName'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { flyToCart, useFlights } from '@/features/cart/flights'
import { ordersApi } from '@/features/orders/api'
import { usersApi } from '@/features/users/api'
import AccountPage from '@/features/users/pages/AccountPage'
import { dayPart } from '@/lib/dayPart'

const signIn = (...roles: Role[]) =>
  useAuthStore.setState({
    user: roles.length ? { userId: 1, fullName: 'Test Person', phone: '9000000000', roles } : null,
  })

/** The given time in India. */
const india = (time: string) => new Date(`2026-12-26T${time}:00+05:30`)

beforeEach(async () => {
  await i18n.changeLanguage('en')
  signIn()
})

describe('greeting by the time of day', () => {
  it.each([
    ['03:00', 'morning'],
    ['11:59', 'morning'],
    ['12:00', 'afternoon'],
    ['16:59', 'afternoon'],
    ['17:00', 'evening'],
    ['02:59', 'evening'],
  ])('at %s in India it is %s', (time, part) => {
    expect(dayPart(india(time))).toBe(part)
  })

  it('uses the first name, in every language, and works for guests', async () => {
    const morning = india('08:00')
    expect(greetingFor(i18n.t, ' Test  Person ', morning)).toBe('Good morning, Test')
    expect(greetingFor(i18n.t, null, morning)).toBe('Good morning')
    for (const lang of ['mr', 'hi']) {
      await i18n.changeLanguage(lang)
      expect(greetingFor(i18n.t, 'Test', morning)).toMatch(/Test/)
      expect(greetingFor(i18n.t, 'Test', morning)).not.toMatch(/Good|greeting/)
    }
  })

  it('keeps the page name as the heading, for screen readers', () => {
    signIn('OWNER')
    render(<GreetingBand title="Business Overview" />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Business Overview')
    expect(screen.getByText(/^Good .*, Test$/)).toBeInTheDocument()
  })
})

describe('people who work here, inside the shop', () => {
  const show = () =>
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <WorkHomeLink />
        <Routes>
          <Route element={<CustomerAccountOnly />}>
            <Route path="/orders" element={<p>The orders page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>,
    )

  it.each([
    ['OWNER', '/staff/dashboard', 'Back to dashboard'],
    ['STAFF', '/staff/sale', 'Back to counter'],
    ['DELIVERY', '/delivery', 'Back to deliveries'],
  ] as const)('%s gets a way back and an explanation instead of an error', (role, to, label) => {
    signIn(role)
    show()
    for (const link of screen.getAllByTestId('work-home-link')) {
      expect(link).toHaveAttribute('href', expect.stringContaining(to))
      expect(link).toHaveTextContent(label)
    }
    expect(screen.queryByText('The orders page')).toBeNull()
    expect(screen.getByRole('heading', { name: 'This page is for customers' })).toBeInTheDocument()
    // Riders cannot open the staff orders page, so they are not sent there.
    const orders = screen.queryByRole('link', { name: "See customers' orders" })
    if (role === 'DELIVERY') expect(orders).toBeNull()
    else expect(orders).toHaveAttribute('href', '/staff/orders')
  })

  it.each([[[]], [['CUSTOMER']], [['OWNER', 'CUSTOMER']]] as Role[][][])(
    'lets %j through to the page',
    (roles) => {
      signIn(...roles)
      show()
      expect(screen.getByText('The orders page')).toBeInTheDocument()
    },
  )
})

describe('the account page', () => {
  const open = (role: Role) => {
    signIn(role)
    const orders = vi.spyOn(ordersApi, 'listCustomerOrders').mockResolvedValue([])
    const addresses = vi.spyOn(usersApi, 'listAddresses').mockResolvedValue([])
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <AccountPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    return { orders, addresses }
  }

  it('does not ask the server for customer data with a shop account', () => {
    const { orders, addresses } = open('OWNER')
    expect(orders).not.toHaveBeenCalled()
    expect(addresses).not.toHaveBeenCalled()
    expect(screen.getByText(/You are signed in with a shop account/)).toBeInTheDocument()
    expect(screen.getByTestId('work-home-link')).toHaveAttribute('href', '/staff/dashboard')
    expect(screen.queryByRole('heading', { name: i18n.t('addresses.title') })).toBeNull()
    expect(screen.getByRole('heading', { name: i18n.t('account.securityTitle') })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Change your name' })).toBeVisible()
  })

  it('shows customers their orders and addresses', () => {
    const { orders, addresses } = open('CUSTOMER')
    expect(orders).toHaveBeenCalled()
    expect(addresses).toHaveBeenCalled()
    expect(screen.getByRole('heading', { name: i18n.t('addresses.title') })).toBeVisible()
    expect(screen.queryByTestId('work-home-link')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Change your name' })).toBeNull()
  })
})

describe("the owner's own name", () => {
  it('is saved from the account page and used in the greeting', async () => {
    const user = userEvent.setup()
    const saved = vi.spyOn(accountApi, 'updateOwnerName').mockResolvedValue({
      id: 1,
      fullName: 'New Name',
      phone: '9000000000',
      email: null,
      roles: 'OWNER',
    })
    signIn('OWNER')
    const show = () => (
      <QueryClientProvider client={new QueryClient()}>
        <GreetingBand title="Business Overview" />
        <OwnerName name={useAuthStore.getState().user?.fullName ?? ''} />
      </QueryClientProvider>
    )
    const { rerender } = render(show())
    await user.click(screen.getByRole('button', { name: 'Change your name' }))
    const field = screen.getByLabelText('Your name')
    await user.clear(field)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(field, ' New Name ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(saved).toHaveBeenCalledWith({ fullName: 'New Name' })
    expect(await screen.findByText(/^Good .*, New$/)).toBeInTheDocument()
    expect(useAuthStore.getState().user?.roles).toEqual(['OWNER'])
    rerender(show())
    expect(screen.getByRole('heading', { name: 'New Name' })).toBeVisible()
  })
})

describe('light and dark', () => {
  afterEach(() => localStorage.clear())

  it('is one button that says what it will do', async () => {
    const user = userEvent.setup()
    render(<ThemeSwitcher />)
    const button = screen.getByTestId('theme-switcher')
    const before = document.documentElement.classList.contains('dark')
    const label = button.getAttribute('aria-label')
    await user.click(button)
    expect(document.documentElement.classList.contains('dark')).toBe(!before)
    expect(button.getAttribute('aria-label')).not.toBe(label)
    await user.click(button)
    expect(document.documentElement.classList.contains('dark')).toBe(before)
  })
})

describe('photo flying to the cart', () => {
  const box = (left: number, top: number, size: number) =>
    ({ left, top, width: size, height: size, right: left + size, bottom: top + size }) as DOMRect

  const card = () => {
    const { container } = render(
      <>
        <article>
          <img src="/vegetables/tomato.jpg" alt="Tomato" />
        </article>
        <a data-cart-target href="/cart">
          Cart
        </a>
      </>,
    )
    const cart = container.querySelector<HTMLElement>('[data-cart-target]')!
    vi.spyOn(cart, 'getClientRects').mockReturnValue([box(300, 0, 40)] as unknown as DOMRectList)
    vi.spyOn(cart, 'getBoundingClientRect').mockReturnValue(box(300, 0, 40))
    const article = container.querySelector('article')!
    vi.spyOn(within(article).getByRole('img'), 'getBoundingClientRect').mockReturnValue(
      box(0, 400, 200),
    )
    return article
  }
  const reducedMotion = (matches: boolean) =>
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
    )

  beforeEach(() => useFlights.setState({ flights: [] }))
  afterEach(() => vi.unstubAllGlobals())

  it('goes from the middle of the photo to the middle of the cart button', () => {
    reducedMotion(false)
    flyToCart(card())
    // Photo 200 px at (0, 400) shrinks to 120 px around its middle (100, 500); the cart's middle is (320, 20).
    expect(useFlights.getState().flights).toMatchObject([
      { left: 40, top: 440, size: 120, dx: 220, dy: -480 },
    ])
  })

  it('does not move anything for people who asked for less movement', () => {
    reducedMotion(true)
    flyToCart(card())
    expect(useFlights.getState().flights).toEqual([])
  })
})
