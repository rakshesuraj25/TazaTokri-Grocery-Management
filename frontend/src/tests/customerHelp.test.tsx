import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { authApi } from '@/features/auth/api'
import ForgotPasswordPage from '@/features/auth/pages/ForgotPasswordPage'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { customerHelpApi } from '@/features/customer-help/api'
import { PhoneCheckCard } from '@/features/customer-help/components/PhoneCheckCard'
import CustomerHelpPage from '@/features/customer-help/pages/CustomerHelpPage'
import ContactPage from '@/features/legal/pages/ContactPage'
import PolicyPage from '@/features/legal/pages/PolicyPage'
import { POLICIES } from '@/features/legal/policies'
import { storeSettingsApi } from '@/features/settings/api'
import { shopContactApi } from '@/features/shop-contact/api'
import type { ShopContact } from '@/features/shop-contact/types'
import { ApiRequestError } from '@/lib/api'

const SHOP: ShopContact = {
  legalName: 'Test Vegetable Shop',
  address: null,
  phone: '9000000010',
  whatsapp: null,
  email: null,
  complaintsName: 'Test Person',
}

function show(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

function loginAs(role: Role) {
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Test', phone: '9000000003', roles: [role] },
    activeRole: role,
    isHydrated: true,
  })
}

describe('customer help', () => {
  beforeEach(async () => {
    vi.restoreAllMocks()
    vi.spyOn(shopContactApi, 'get').mockResolvedValue(SHOP)
    await i18n.changeLanguage('en')
  })

  it('tells the truth when the shop has to send the code, and resets without a token', async () => {
    const user = userEvent.setup()
    vi.spyOn(authApi, 'forgotPassword').mockResolvedValue({
      message: 'x',
      resetToken: null,
      expiresInMinutes: 30,
      shopSendsCode: true,
    })
    const reset = vi.spyOn(authApi, 'resetPassword').mockResolvedValue({ message: 'ok' })
    show(<ForgotPasswordPage />)
    await user.type(screen.getByLabelText(/mobile number/i), '9000000003')
    await user.click(screen.getByRole('button', { name: /send verification code/i }))

    expect(await screen.findByTestId('shop-sends-code')).toHaveTextContent('9000000003')
    const link = await screen.findByRole('link', { name: /tell the shop/i })
    expect(link.getAttribute('href')).toContain('wa.me/919000000010')

    await user.type(screen.getByLabelText(/6-digit verification code/i), '654321')
    await user.type(screen.getByLabelText(/^new password$/i), 'NewPass123')
    await user.type(screen.getByLabelText(/confirm new password/i), 'NewPass123')
    await user.click(screen.getByRole('button', { name: /reset password/i }))
    await waitFor(() => expect(reset).toHaveBeenCalledOnce())
    expect(reset.mock.calls[0][0]).toMatchObject({ otp: '654321', resetToken: '' })
  })

  it('lets the owner make a code and send it only to the number on the account', async () => {
    const user = userEvent.setup()
    loginAs('OWNER')
    vi.spyOn(customerHelpApi, 'passwordRequests').mockResolvedValue([
      {
        id: 7,
        fullName: 'Test Customer',
        phone: '9000000003',
        requestedAt: '2026-12-25T10:00:00',
        codeExpiresAt: null,
      },
    ])
    vi.spyOn(customerHelpApi, 'makeCode').mockResolvedValue({
      fullName: 'Test Customer',
      phone: '9000000003',
      code: '482913',
      validMinutes: 30,
    })
    show(<CustomerHelpPage />)
    await user.click(await screen.findByRole('button', { name: /make code/i }))
    expect(await screen.findByText('482913')).toBeInTheDocument()
    const href = screen.getByRole('link', { name: /9000000003/ }).getAttribute('href') ?? ''
    expect(href).toContain('wa.me/919000000003')
    expect(decodeURIComponent(href)).toContain('482913')
  })

  it('sends the code for a new number only to that new number', async () => {
    const user = userEvent.setup()
    loginAs('OWNER')
    vi.spyOn(customerHelpApi, 'passwordRequests').mockResolvedValue([
      {
        id: 8,
        fullName: 'Test Customer',
        phone: '9000000003',
        requestedAt: '2026-12-25T10:00:00',
        codeExpiresAt: null,
        newPhone: '9000000050',
      },
    ])
    const makeCode = vi.spyOn(customerHelpApi, 'makeCode').mockResolvedValue({
      fullName: 'Test Customer',
      phone: '9000000050',
      code: '482913',
      validMinutes: 30,
    })
    show(<CustomerHelpPage />)
    const panel = await screen.findByTestId('password-help')
    expect(await within(panel).findByText('9000000050')).toBeInTheDocument()
    expect(panel).toHaveTextContent('9000000003')
    expect(panel).toHaveTextContent(/has a new phone number/i)
    expect(panel).toHaveTextContent(/call the old number first/i)

    await user.click(within(panel).getByRole('button', { name: /make code/i }))
    expect(makeCode.mock.calls[0][0]).toBe(8)
    const link = await within(panel).findByRole('link', { name: /9000000050/ })
    const href = decodeURIComponent(link.getAttribute('href') ?? '')
    expect(href).toContain('wa.me/919000000050')
    expect(href).toContain('482913')
    expect(href).toMatch(/new phone number/i)
  })

  it('hides passwords from staff and refuses a number that does not match', async () => {
    const user = userEvent.setup()
    loginAs('STAFF')
    const requests = vi.spyOn(customerHelpApi, 'passwordRequests')
    const confirm = vi
      .spyOn(customerHelpApi, 'confirmPhone')
      .mockRejectedValueOnce(new ApiRequestError({ status: 400, message: 'no' }))
      .mockResolvedValueOnce({ fullName: 'Test Customer', phone: '9000000003' })
    show(<CustomerHelpPage />)
    expect(screen.queryByTestId('password-help')).not.toBeInTheDocument()
    expect(requests).not.toHaveBeenCalled()

    const number = screen.getByLabelText(/number the message came from/i)
    await user.click(number)
    await user.paste('+91 90000 00003')
    expect(number).toHaveValue('9000000003')
    await user.type(screen.getByLabelText(/code in the message/i), '123456')
    await user.click(screen.getByRole('button', { name: /check number/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/do not accept/i)

    await user.click(screen.getByRole('button', { name: /check number/i }))
    expect(await screen.findByRole('status')).toHaveTextContent('Test Customer')
    expect(confirm.mock.lastCall?.[0]).toEqual({ phone: '9000000003', code: '123456' })
  })

  it('asks a customer to confirm the number, and stops asking when it is checked', async () => {
    loginAs('CUSTOMER')
    const mine = vi
      .spyOn(customerHelpApi, 'myPhoneCheck')
      .mockResolvedValue({ checked: false, code: '135790' })
    const { unmount } = show(<PhoneCheckCard />)
    const link = await screen.findByRole('link', { name: /send on whatsapp/i })
    expect(decodeURIComponent(link.getAttribute('href') ?? '')).toContain('135790')
    unmount()

    mine.mockResolvedValue({ checked: true, code: null })
    show(<PhoneCheckCard />)
    await waitFor(() => expect(mine).toHaveBeenCalledTimes(2))
    expect(screen.queryByTestId('my-phone-check')).not.toBeInTheDocument()
  })
})

describe('shop information pages', () => {
  beforeEach(() => vi.restoreAllMocks())

  it('shows only the contact details the owner filled in', async () => {
    vi.spyOn(shopContactApi, 'get').mockResolvedValue(SHOP)
    show(<ContactPage />)
    expect(await screen.findByText('Test Vegetable Shop')).toBeInTheDocument()
    expect(screen.getByText('+91 9000000010')).toHaveAttribute('href', 'tel:+919000000010')
    expect(screen.queryByText('Address')).not.toBeInTheDocument()
  })

  it('puts the real delivery numbers into the terms', async () => {
    vi.spyOn(storeSettingsApi, 'getPublic').mockResolvedValue({
      pincodes: [],
      minOrder: 175,
      deliveryFee: 35,
      freeDeliveryAbove: 450,
      cutoffTime: '17:30',
      storeOpen: true,
      onlinePaymentAvailable: false,
    })
    show(<PolicyPage id="terms" />)
    expect(await screen.findByText(/₹175/)).toBeInTheDocument()
    expect(screen.getByText(/5:30 PM/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/\{\w+\}/)
  })

  it('has the same sections and points in every language', () => {
    for (const id of ['privacy', 'terms', 'refunds'] as const) {
      const shape = POLICIES.en[id].map((s) => s.points.length)
      expect(POLICIES.mr[id].map((s) => s.points.length)).toEqual(shape)
      expect(POLICIES.hi[id].map((s) => s.points.length)).toEqual(shape)
    }
  })
})
