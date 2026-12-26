import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { accountApi } from '@/features/auth/api'
import { GreetingBand } from '@/features/auth/components/Greeting'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { authKeys } from '@/features/auth/hooks'
import { PROFILE_PICTURES } from '@/features/auth/profilePictures'
import { useAuthStore } from '@/features/auth/store'
import type { UserResponse } from '@/features/auth/types'
import { EXPECTED_VEGETABLE_IMAGES } from '@/features/catalog/vegetableImages'
import { DeliveryRide } from '@/features/orders/components/DeliveryRide'
import { OrderStatusStepper } from '@/features/orders/components/OrderStatusStepper'
import { usersApi } from '@/features/users/api'
import { AddressList } from '@/features/users/components/AddressList'
import { ProfileCard } from '@/features/users/components/ProfileCard'
import type { CustomerAddress } from '@/features/users/types'

const person: UserResponse = {
  id: 7,
  fullName: 'Test Person',
  phone: '9000000000',
  email: null,
  roles: ['CUSTOMER'],
  avatar: null,
  memberSince: '2026-12-01',
}

function show(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
  return client
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  useAuthStore.setState({
    user: { userId: 7, fullName: 'Test Person', phone: '9000000000', roles: ['CUSTOMER'] },
  })
  vi.spyOn(accountApi, 'getProfile').mockResolvedValue(person)
})

describe('my profile', () => {
  it('saves a new name and greets with it, also after the next page asks who is signed in', async () => {
    const user = userEvent.setup()
    const saved = vi
      .spyOn(accountApi, 'updateProfile')
      .mockResolvedValue({ ...person, fullName: 'New Name' })
    const client = show(
      <>
        <GreetingBand title="Shop" />
        <ProfileCard />
      </>,
    )
    client.setQueryData(authKeys.me, { roles: ['CUSTOMER'], fullName: 'Test Person' })
    expect(await screen.findByText('With us since December 2026')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Change your name' }))
    const field = screen.getByLabelText('Your name')
    await user.clear(field)
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    await user.type(field, ' New Name ')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(saved).toHaveBeenCalledWith({ fullName: 'New Name' })
    expect(await screen.findByRole('heading', { name: 'New Name' })).toBeVisible()
    expect(screen.getByText(/^Good .*, New$/)).toBeInTheDocument()
    expect(useAuthStore.getState().user?.roles).toEqual(['CUSTOMER'])
    expect(client.getQueryData(authKeys.me)).toMatchObject({ fullName: 'New Name' })
  })

  it('takes one of our vegetables as picture, or the first letter again', async () => {
    const user = userEvent.setup()
    const saved = vi
      .spyOn(accountApi, 'updateProfile')
      .mockImplementation(async ({ avatar }) => ({ ...person, avatar: avatar || null }))
    show(<ProfileCard />)
    const picture = () => screen.getAllByTestId('profile-picture')[0]
    expect(picture()).toHaveTextContent('T')

    await user.click(screen.getByRole('button', { name: 'Choose your picture' }))
    await user.click(screen.getByRole('button', { name: 'Tomato' }))
    expect(saved).toHaveBeenLastCalledWith({ avatar: 'tomato' })
    await waitFor(() => expect(picture()).toHaveAttribute('src', '/vegetables/small/tomato.jpg'))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    await user.click(screen.getByRole('button', { name: 'Choose your picture' }))
    expect(screen.getByRole('button', { name: 'Tomato' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: /First letter/ }))
    expect(saved).toHaveBeenLastCalledWith({ avatar: '' })
    await waitFor(() => expect(picture()).toHaveTextContent('T'))
  })

  it('offers only photos we have, with a name in every language', () => {
    const photos = EXPECTED_VEGETABLE_IMAGES.map(({ slug }) => slug)
    for (const picture of PROFILE_PICTURES) {
      expect(photos).toContain(picture)
      for (const lng of ['en', 'mr', 'hi']) {
        expect(i18n.exists(`account.pictures.${picture}`, { lng, fallbackLng: [] })).toBe(true)
      }
    }
  })

  it('shows the first letter when a picture does not load', () => {
    render(<ProfilePicture name="राम" picture="gone" />)
    fireEvent.error(screen.getByTestId('profile-picture'))
    expect(screen.getByTestId('profile-picture')).toHaveTextContent('र')
  })
})

describe('my addresses', () => {
  const home: CustomerAddress = {
    id: 1,
    label: 'Home',
    line1: 'Flat 1',
    landmark: 'Near the school',
    pincode: '411026',
    defaultAddress: true,
  }
  const office: CustomerAddress = {
    id: 2,
    label: 'Office',
    line1: 'Desk 2',
    pincode: '411039',
    defaultAddress: false,
  }

  it('can be changed, made the main one and removed after a question', async () => {
    const user = userEvent.setup()
    vi.spyOn(usersApi, 'listAddresses').mockResolvedValue([office, home])
    const update = vi.spyOn(usersApi, 'updateAddress').mockResolvedValue(home)
    const makeDefault = vi.spyOn(usersApi, 'makeDefaultAddress').mockResolvedValue(office)
    const remove = vi.spyOn(usersApi, 'removeAddress').mockResolvedValue()
    show(<AddressList />)

    await user.click(await screen.findByRole('button', { name: 'Change address: Home' }))
    const line = screen.getByLabelText('Address line 1')
    expect(line).toHaveValue('Flat 1')
    await user.clear(line)
    await user.type(line, 'Flat 22')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        1,
        expect.objectContaining({ line1: 'Flat 22', landmark: 'Near the school' }),
      ),
    )
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    // Only the address that is not the main one yet can become it.
    await user.click(screen.getByRole('button', { name: 'Use as main address' }))
    expect(makeDefault.mock.calls[0][0]).toBe(2)

    await user.click(screen.getByRole('button', { name: 'Remove address: Office' }))
    const question = screen.getByRole('dialog')
    expect(question).toHaveTextContent('Remove “Office” from your addresses?')
    expect(remove).not.toHaveBeenCalled()
    await user.click(within(question).getByRole('button', { name: 'Remove address' }))
    expect(remove.mock.calls[0][0]).toBe(2)
  })
})

describe('an order on its way', () => {
  it('shows our scooter only while the rider is out, and hides it from screen readers', () => {
    const { rerender } = render(<OrderStatusStepper status="PACKED" />)
    expect(screen.queryByTestId('order-on-the-way')).toBeNull()
    rerender(<OrderStatusStepper status="OUT_FOR_DELIVERY" />)
    expect(screen.getByTestId('order-on-the-way')).toHaveAttribute('aria-hidden', 'true')
    rerender(<OrderStatusStepper status="DELIVERED" />)
    expect(screen.queryByTestId('order-on-the-way')).toBeNull()
  })

  it('drives in daylight by day and past lit windows at night', () => {
    vi.useFakeTimers()
    const sky = (time: string) => {
      vi.setSystemTime(new Date(`2026-12-26T${time}:00+05:30`))
      const { container, unmount } = render(<DeliveryRide />)
      const html = container.innerHTML
      unmount()
      return html
    }
    expect(sky('11:00')).not.toBe(sky('22:00'))
    expect(sky('11:00')).toBe(sky('15:00'))
    vi.useRealTimers()
  })
})
