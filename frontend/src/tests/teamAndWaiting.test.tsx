import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { StaffMenu } from '@/components/layout/StaffMenu'
import { TooltipProvider } from '@/components/ui/tooltip'
import { accountApi } from '@/features/auth/api'
import { AccountSecuritySection } from '@/features/auth/components/AccountSecuritySection'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { RiderDayPanel } from '@/features/delivery/components/RiderDayPanel'
import { mapsRoute } from '@/features/delivery/maps'
import { WaitingStrip } from '@/features/orders/components/WaitingStrip'
import { usersApi } from '@/features/users/api'
import UsersPage from '@/features/users/pages/UsersPage'
import type { TeamMember } from '@/features/users/types'
import { ApiRequestError } from '@/lib/api'
import { server } from '@/mocks/server'

const person = (id: number, fullName: string, roles: Role[], active = true): TeamMember => ({
  id,
  fullName,
  phone: `900000000${id}`,
  roles,
  active,
})
const owner = person(1, 'Test Owner', ['OWNER'])
const worker = person(2, 'Counter Person', ['STAFF'])
const oldRider = person(3, 'Old Rider', ['DELIVERY'], false)

function show(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

function logIn(roles: Role[]) {
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Test Owner', phone: '9000000001', roles },
  })
}

beforeEach(async () => {
  localStorage.clear()
  await i18n.changeLanguage('en')
  logIn(['OWNER'])
})

describe('the team', () => {
  beforeEach(() => {
    vi.spyOn(usersApi, 'team').mockResolvedValue([owner, worker, oldRider])
  })

  it('lists owner, staff and stopped logins; the owner cannot be changed here', async () => {
    show(<UsersPage />)
    const you = await screen.findByTestId('person-1')
    expect(you).toHaveTextContent('Test Owner (you)')
    expect(within(you).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.getByTestId('person-2')).toHaveTextContent('Staff')
    expect(screen.getByTestId('person-2')).not.toHaveTextContent('Login off')
    expect(screen.getByTestId('person-3')).toHaveTextContent('Login off')
  })

  it('changes the name and work of a worker', async () => {
    const saved = vi.spyOn(usersApi, 'changeWorker').mockResolvedValue(worker)
    const user = userEvent.setup()
    show(<UsersPage />)
    await user.click(await screen.findByRole('button', { name: 'Edit: Counter Person' }))
    const dialog = within(await screen.findByRole('dialog'))
    const name = dialog.getByLabelText('Full name')
    await user.clear(name)
    await user.type(name, 'New Name')
    await user.click(dialog.getByRole('checkbox', { name: 'Delivery' }))
    await user.click(dialog.getByRole('button', { name: 'Save' }))
    expect(saved).toHaveBeenCalledWith(2, { fullName: 'New Name', roles: ['STAFF', 'DELIVERY'] })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('keeps one kind of work, switches a login off and back on', async () => {
    const switched = vi.spyOn(usersApi, 'switchLogin').mockResolvedValue(worker)
    const user = userEvent.setup()
    show(<UsersPage />)
    await user.click(await screen.findByRole('button', { name: 'Edit: Counter Person' }))
    const staff = screen.getAllByRole('checkbox', { name: 'Staff' })[0]
    await user.click(staff)
    expect(staff).toBeChecked()
    await user.click(screen.getByRole('button', { name: 'Switch login off' }))
    await waitFor(() => expect(switched).toHaveBeenCalledWith(2, false))
    await user.click(await screen.findByRole('button', { name: 'Edit: Old Rider' }))
    await user.click(screen.getByRole('button', { name: 'Switch login on' }))
    await waitFor(() => expect(switched).toHaveBeenLastCalledWith(3, true))
  })

  it("says in the owner's language why a number cannot be used, and keeps the picture", async () => {
    const taken = new ApiRequestError({ status: 409, message: 'Phone already registered' })
    const change = vi.spyOn(accountApi, 'updateOwnerPhone').mockRejectedValueOnce(taken)
    vi.spyOn(usersApi, 'registerUser').mockRejectedValueOnce(taken)
    await i18n.changeLanguage('mr')
    const user = userEvent.setup()
    show(<UsersPage />)
    await user.type(screen.getByLabelText('नवीन मोबाईल नंबर'), '9000000009')
    await user.type(screen.getByLabelText('सध्याचा पासवर्ड'), 'Secret123')
    await user.click(screen.getByRole('button', { name: 'नंबर बदला' }))
    expect(await screen.findByText('या नंबरचे खाते आधीच आहे.')).toBeInTheDocument()

    change.mockResolvedValueOnce({
      message: 'Mobile number updated successfully',
      user: { ...owner, phone: '9000000009', email: null, avatar: 'tomato' },
      token: 'new-token',
      expiresInMinutes: 60,
    })
    await user.click(screen.getByRole('button', { name: 'नंबर बदला' }))
    await waitFor(() =>
      expect(useAuthStore.getState().user).toMatchObject({ phone: '9000000009', avatar: 'tomato' }),
    )

    expect(screen.queryByText('या नंबरचे खाते आधीच आहे.')).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('पूर्ण नाव'), 'New Person')
    await user.type(screen.getByLabelText('फोन नंबर'), '9000000002')
    await user.type(screen.getByLabelText('पासवर्ड'), 'Secret123')
    await user.click(screen.getByRole('button', { name: 'नवीन व्यक्ती जोडा' }))
    expect(await screen.findByText('या नंबरचे खाते आधीच आहे.')).toBeInTheDocument()
  })

  it.each([
    [['STAFF'], false],
    [['DELIVERY'], false],
    [['CUSTOMER'], true],
  ] as [Role[], boolean][])('%s: may delete their own account = %s', (roles, allowed) => {
    vi.spyOn(accountApi, 'getProfile').mockResolvedValue({ ...worker, email: null })
    logIn(roles)
    show(<AccountSecuritySection />)
    expect(screen.queryAllByText('Delete Account').length > 0).toBe(allowed)
  })
})

describe('work that waits', () => {
  const answer = (help: number) =>
    server.use(
      http.get('*/api/staff/waiting', () =>
        HttpResponse.json({ orders: 4, riders: 2, complaints: 0, help }),
      ),
    )

  it('stands beside its pages in the menu, and beside a folded section as a sum', async () => {
    answer(1)
    const user = userEvent.setup()
    show(<StaffMenu />)
    const orders = await screen.findByRole('link', { name: 'Orders, 4 waiting' })
    expect(orders).toHaveAttribute('href', '/staff/orders')
    expect(screen.getByRole('link', { name: 'Complaints' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /^Orders/ }))
    expect(screen.queryByRole('link', { name: /^Orders/ })).not.toBeInTheDocument()
    expect(screen.getByTestId('waiting-count')).toHaveTextContent('7')
  })

  it('gives the counter a link for each kind, and nothing when all is done', async () => {
    answer(0)
    const { unmount } = show(<WaitingStrip />)
    expect(await screen.findByRole('link', { name: 'To pack: 4' })).toHaveAttribute(
      'href',
      '/staff/orders',
    )
    expect(screen.getByRole('link', { name: 'Need a rider: 2' })).toBeInTheDocument()
    expect(screen.getAllByRole('link')).toHaveLength(2)
    unmount()

    let asked = false
    server.use(
      http.get('*/api/staff/waiting', () => {
        asked = true
        return HttpResponse.json({ orders: 0, riders: 0, complaints: 0, help: 0 })
      }),
    )
    const { container } = show(<WaitingStrip />)
    await waitFor(() => expect(asked).toBe(true))
    expect(container.querySelector('a')).toBeNull()
  })
})

describe('the rider', () => {
  const day = {
    deliveredToday: 2,
    failedToday: 1,
    cashCollectedToday: '240.00',
    cashToHandOver: '240.00',
  }

  it('sees every finished order with its cash', () => {
    const finishedAt = '2026-12-26T13:42:00'
    show(
      <RiderDayPanel
        day={{
          ...day,
          finished: [
            { orderId: 12, delivered: true, finishedAt, cash: '240.00' },
            { orderId: 11, delivered: false, finishedAt, cash: '0.00', failureReason: 'Not home' },
            { orderId: 10, delivered: true, finishedAt, cash: '0.00' },
          ],
        }}
      />,
    )
    const [cash, failed, paid] = within(screen.getByTestId('rider-finished')).getAllByRole(
      'listitem',
    )
    expect(cash).toHaveTextContent('₹240.00')
    expect(failed).toHaveTextContent('Not home')
    expect(failed).not.toHaveTextContent('₹')
    expect(paid).toHaveTextContent('No cash')
  })

  it('shows no empty list when nothing is finished, or the server is older', () => {
    show(<RiderDayPanel day={day} />)
    expect(screen.queryByTestId('rider-finished')).not.toBeInTheDocument()
  })

  it('gets one route past all stops, at most ten', () => {
    const stop = (n: number) => ({ address: `Lane ${n}`, pincode: '411026' })
    expect(mapsRoute(stop(1))).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Lane%201%2C%20411026',
    )
    expect(mapsRoute(stop(1), stop(2), stop(3))).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Lane%203%2C%20411026&waypoints=Lane%201%2C%20411026%7CLane%202%2C%20411026',
    )
    const many = mapsRoute(...Array.from({ length: 14 }, (_, i) => stop(i + 1)))
    expect(many).toContain('destination=Lane%2010')
    expect(many.split('%7C')).toHaveLength(9)
  })
})
