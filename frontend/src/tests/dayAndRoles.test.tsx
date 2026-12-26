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
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { flyToCart, useFlights } from '@/features/cart/flights'
import { loyaltyApi } from '@/features/loyalty/api'
import { ordersApi } from '@/features/orders/api'
import { usersApi } from '@/features/users/api'
import AccountPage from '@/features/users/pages/AccountPage'
import { dayPart } from '@/lib/dayPart'

const signIn = (...roles: Role[]) =>
  useAuthStore.setState({
    user: roles.length ? { userId: 1, fullName: 'Test Person', phone: '9000000000', roles } : null,
  })

const INDIA = 'Asia/Kolkata'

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
    ['20:59', 'evening'],
    ['21:00', 'night'],
    ['02:59', 'night'],
  ])('at %s in India it is %s', (time, part) => {
    expect(dayPart(india(time))).toBe(part)
  })

  it('uses the first name, in every language, and works for guests', async () => {
    const morning = india('08:00')
    const greet = (name: string | null, time = morning) => greetingFor(i18n.t, name, time, INDIA)
    expect(greet(' Test  Person ')).toBe('Good morning, Test')
    expect(greet(null)).toBe('Good morning')
    expect(greet('Test', india('22:15'))).toBe('Good night, Test')
    for (const lang of ['mr', 'hi']) {
      await i18n.changeLanguage(lang)
      const texts = ['08:00', '13:00', '18:00', '23:00'].map((time) => greet('Test', india(time)))
      expect(new Set(texts).size).toBe(4)
      for (const text of texts) {
        expect(text).toMatch(/Test/)
        expect(text).not.toMatch(/Good|greeting/)
      }
    }
  })

  it("follows the person's own clock, also outside India", () => {
    const moment = india('08:00')
    expect(greetingFor(i18n.t, 'Test', moment, INDIA)).toBe('Good morning, Test')
    expect(greetingFor(i18n.t, 'Test', moment, 'America/New_York')).toBe('Good night, Test')
    expect(greetingFor(i18n.t, 'Test', moment, 'Australia/Sydney')).toBe('Good afternoon, Test')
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
  const open = (role: Role, path = '/shop/account') => {
    signIn(role)
    const orders = vi.spyOn(ordersApi, 'listCustomerOrders').mockResolvedValue([])
    const addresses = vi.spyOn(usersApi, 'listAddresses').mockResolvedValue([])
    vi.spyOn(loyaltyApi, 'getMyLoyalty').mockRejectedValue(new Error('off'))
    vi.spyOn(accountApi, 'getProfile').mockRejectedValue(new Error('off'))
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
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
    expect(screen.getByRole('button', { name: 'Change your name' })).toBeVisible()
  })

  it.each([
    ['STAFF', '/staff/profile'],
    ['DELIVERY', '/delivery/profile'],
  ] as const)('opens inside the work area of %s, whose name the owner gives', (role, path) => {
    open(role, path)
    expect(screen.getByRole('heading', { name: 'Test Person' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Change your name' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Choose your picture' })).toBeVisible()
    expect(screen.queryByTestId('work-home-link')).toBeNull()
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
