import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { accountApi } from '@/features/auth/api'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { boxOf, FIRST_VIEW, MAX_ZOOM, moved } from '@/features/auth/photoView'
import { useAuthStore } from '@/features/auth/store'
import type { UserResponse } from '@/features/auth/types'
import { catalogApi } from '@/features/catalog/api'
import { complaintsApi } from '@/features/complaints/api'
import { ProfileCard } from '@/features/users/components/ProfileCard'
import i18n from '@/i18n'
import * as crop from '@/lib/cropPhoto'

const person: UserResponse = {
  id: 7,
  fullName: 'Test Person',
  phone: '9000000000',
  email: null,
  roles: ['CUSTOMER'],
  avatar: 'tomato',
}
const file = new File(['made-up photo'], 'IMG_1.jpg', { type: 'image/jpeg' })

function show(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

/** jsdom does not read photos, so the test says that it has arrived. */
function photoArrives(width: number, height: number) {
  const img = screen.getByTestId('photo-window').querySelector('img')!
  Object.defineProperty(img, 'naturalWidth', { value: width })
  Object.defineProperty(img, 'naturalHeight', { value: height })
  fireEvent.load(img)
  return img
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  let n = 0
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => `blob:${++n}`, revokeObjectURL: () => {} }),
  )
  useAuthStore.setState({
    user: {
      userId: 7,
      fullName: 'Test Person',
      phone: '9000000000',
      roles: ['CUSTOMER'],
      avatar: 'tomato',
    },
  })
  vi.spyOn(accountApi, 'getProfile').mockResolvedValue(person)
  vi.spyOn(catalogApi, 'listPublicVegetables').mockResolvedValue([])
})
afterEach(() => vi.restoreAllMocks())

describe('my own photo as profile picture', () => {
  const openWindow = async () => {
    const user = userEvent.setup()
    show(<ProfileCard />)
    await user.click(screen.getByRole('button', { name: 'Choose your picture' }))
    return user
  }

  it('takes a photo, saves only the part in the circle, and shows it', async () => {
    const small = new Blob(['small'], { type: 'image/jpeg' })
    const cut = vi.spyOn(crop, 'cutProfilePhoto').mockResolvedValue(small)
    const saved = vi
      .spyOn(accountApi, 'saveOwnPhoto')
      .mockResolvedValue({ ...person, avatar: 'photo-new' })
    const user = await openWindow()
    expect(screen.getByText('Only you see your photo.')).toBeInTheDocument()

    await user.upload(screen.getByLabelText('Choose a photo'), file)
    expect(screen.getByRole('heading', { name: 'Fit your photo' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Use this photo' })).toBeDisabled()
    photoArrives(3000, 4000)

    fireEvent.change(screen.getByLabelText('Bigger or smaller'), { target: { value: '2' } })
    const box = screen.getByTestId('photo-window')
    for (let i = 0; i < 100; i++) fireEvent.keyDown(box, { key: 'ArrowRight' })
    await user.click(screen.getByRole('button', { name: 'Use this photo' }))

    const chosen = cut.mock.calls[0][1]
    expect(chosen.left).toBeCloseTo(0)
    expect(chosen.right).toBeCloseTo(0.5)
    expect(chosen.bottom - chosen.top).toBeCloseTo(0.375)
    expect(saved).toHaveBeenCalledWith(small)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(screen.getByTestId('profile-picture')).toHaveAttribute('src', 'blob:2')
    expect(useAuthStore.getState().user?.avatar).toBe('photo-new')
  })

  it('goes back for another photo, and explains when a photo cannot be opened', async () => {
    const user = await openWindow()
    await user.upload(screen.getByLabelText('Choose a photo'), file)
    await user.click(screen.getByRole('button', { name: 'Another photo' }))
    expect(screen.getByRole('button', { name: 'Tomato' })).toHaveAttribute('aria-pressed', 'true')

    await user.upload(screen.getByLabelText('Take a photo'), file)
    fireEvent.error(screen.getByTestId('photo-window').querySelector('img')!)
    expect(within(screen.getByRole('dialog')).getByRole('alert')).toHaveTextContent(
      'This photo cannot be opened',
    )
  })

  it('tells staff that the owner sees the photo too', async () => {
    useAuthStore.setState((s) => ({ user: { ...s.user!, roles: ['STAFF'] } }))
    await openWindow()
    expect(screen.getByText('Only you and the owner see your photo.')).toBeInTheDocument()
  })

  it('asks for the photo of the right person, and shows the letter when there is none', async () => {
    const asked = vi.spyOn(accountApi, 'ownPhoto').mockImplementation(async (picture) => {
      if (picture === 'photo-gone') throw new Error('404')
      return `blob:${picture}`
    })
    show(
      <>
        <ProfilePicture name="Asha" picture="photo-a" />
        <ProfilePicture name="Ravi" picture="photo-b" teamMemberId={5} />
        <ProfilePicture name="Kiran" picture="photo-gone" teamMemberId={6} />
      </>,
    )
    await waitFor(() => expect(screen.getAllByTestId('profile-picture')).toHaveLength(3))
    const [own, team, gone] = screen.getAllByTestId('profile-picture')
    expect(own).toHaveAttribute('src', 'blob:photo-a')
    expect(team).toHaveAttribute('src', 'blob:photo-b')
    expect(gone).toHaveTextContent('K')
    expect(asked.mock.calls).toEqual([
      ['photo-a', undefined],
      ['photo-b', 5],
      ['photo-gone', 6],
    ])
  })
})

describe('the round window never leaves the photo', () => {
  const inside = (view: Parameters<typeof boxOf>[0], size = { width: 3000, height: 4000 }) => {
    const box = boxOf(view, size)
    expect(Math.min(box.left, box.top)).toBeGreaterThanOrEqual(-1e-9)
    expect(Math.max(box.right, box.bottom)).toBeLessThanOrEqual(1 + 1e-9)
    // It is always a square of the photo, so nobody looks thin or wide.
    expect((box.right - box.left) * size.width).toBeCloseTo((box.bottom - box.top) * size.height)
    return box
  }

  it.each([
    { width: 3000, height: 4000 },
    { width: 4000, height: 2250 },
    { width: 90, height: 90 },
  ])('for a photo of $width x $height', (size) => {
    let view = moved(FIRST_VIEW, size)
    inside(view, size)
    for (const by of [{ dx: 9, dy: 9 }, { closer: 50 }, { dx: -9 }, { closer: 0.4, dy: -9 }]) {
      view = moved(view, size, by)
      inside(view, size)
      expect(view.zoom).toBeGreaterThanOrEqual(1)
      expect(view.zoom).toBeLessThanOrEqual(MAX_ZOOM)
    }
  })

  it('moves the photo as far as the finger', () => {
    const size = { width: 1000, height: 1000 }
    const close = moved({ x: 0.5, y: 0.5, zoom: 2 }, size)
    // A quarter of the window to the right shows what is left of it: a quarter of the half that is seen.
    expect(moved(close, size, { dx: 0.25 }).x).toBeCloseTo(0.375)
  })
})

describe('a photo of a problem', () => {
  it('is made smaller before it is sent, because the server takes no photo as big as a phone makes it', async () => {
    const small = new Blob(['small'], { type: 'image/jpeg' })
    vi.spyOn(crop, 'shrinkPhoto').mockResolvedValue(small)
    const sent = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ id: 1 })))
    await complaintsApi.submit(77, ['5'], ' Weight is less ', file)
    const form = sent.mock.calls[0][1]!.body as FormData
    expect(form.get('description')).toBe('Weight is less')
    expect((form.get('photo') as File).size).toBe(small.size)
  })

  it('goes as it is when this browser cannot open it', async () => {
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        decode = () => Promise.reject(new Error('unknown kind of photo'))
      },
    )
    expect(await crop.shrinkPhoto(file)).toBe(file)
    vi.unstubAllGlobals()
  })
})
