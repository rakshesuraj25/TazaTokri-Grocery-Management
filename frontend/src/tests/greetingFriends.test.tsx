import { existsSync } from 'node:fs'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/features/auth/store'
import { FallingLeaves } from '@/features/catalog/components/FallingLeaves'
import { GreetingFriends } from '@/features/catalog/components/GreetingFriends'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { useFavouritesStore } from '@/features/catalog/favouritesStore'
import { FRIENDS, friendsFor } from '@/features/catalog/friends'
import { catalogKeys } from '@/features/catalog/hooks'
import type { PublicVegetable } from '@/features/catalog/types'
import { EXPECTED_VEGETABLE_IMAGES } from '@/features/catalog/vegetableImages'
import { ProfileCard } from '@/features/users/components/ProfileCard'
import i18n from '@/i18n'

const veg = (id: number, nameEn: string, category = 'Everyday Vegetables'): PublicVegetable => ({
  id,
  nameEn,
  nameMr: `${nameEn} (mr)`,
  category,
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  inStock: true,
  options: [
    { unitId: id, label: '1 KG', quantityInBaseUnit: '1', price: '40.00', defaultOption: true },
  ],
})
const [tomato, onion, carrot, spinach, garlic] = [
  veg(1, 'Tomato'),
  veg(2, 'Onion'),
  veg(3, 'Carrot'),
  veg(4, 'Spinach (Palak)', 'Leafy Vegetables'),
  veg(5, 'Garlic', 'Herbs'),
]

/** Pictures arrive at once, everything is on screen, and the person may want less movement. */
function browser({ lessMovement = false } = {}) {
  vi.stubGlobal(
    'Image',
    class {
      onload: (() => void) | null = null
      set src(_: string) {
        queueMicrotask(() => this.onload?.())
      }
    },
  )
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(seen: (entries: { isIntersecting: boolean }[]) => void) {
        seen([{ isIntersecting: true }])
      }
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: lessMovement,
    addEventListener() {},
    removeEventListener() {},
  }))
}

const arrive = () => act(async () => {})
const nextTurn = () => act(async () => vi.advanceTimersByTime(3800))
const onStage = () =>
  [...document.querySelectorAll<HTMLElement>('[data-friend]')].map((f) => f.dataset.friend)
const says = () => screen.getByTestId('friend-says').textContent

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.useFakeTimers()
  browser()
  useAuthStore.setState({
    user: { userId: 7, fullName: 'Asha Patil', phone: '9000000000', roles: ['CUSTOMER'] },
  })
  useFavouritesStore.setState({ ids: [] })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('who comes to greet', () => {
  it('starts with the favourites, then what is usually bought, then one of each kind', () => {
    const all = [tomato, onion, carrot, spinach, garlic]
    expect(friendsFor(all, ['3'], [garlic])).toEqual([carrot, garlic, tomato, spinach, onion])
  })

  it('leaves out a vegetable that has no picture with a face', () => {
    expect(friendsFor([veg(9, 'Moon Fruit'), tomato], ['9'])).toEqual([tomato])
  })

  it('has a picture for every vegetable with a face, and a photo in the shop', () => {
    const photos = EXPECTED_VEGETABLE_IMAGES.map(({ slug }) => slug)
    for (const slug of Object.keys(FRIENDS)) {
      expect(existsSync(`public/friends/${slug}.webp`), slug).toBe(true)
      expect(photos).toContain(slug)
    }
  })
})

describe('a vegetable with a face', () => {
  it('is not drawn before its picture is here, and never for one we do not have', async () => {
    const { rerender } = render(<VegetableFriend slug="tomato" gesture="wave" />)
    expect(onStage()).toEqual([])
    await arrive()
    expect(onStage()).toEqual(['tomato'])
    rerender(<VegetableFriend slug="moon-fruit" />)
    await arrive()
    expect(onStage()).toEqual([])
  })
})

describe('the row of greeting vegetables', () => {
  const row = [tomato, onion, carrot, spinach]

  it('says hello by name first, then each one says its name and price, and makes room', async () => {
    useFavouritesStore.setState({ ids: ['2'] })
    const { container } = render(<GreetingFriends vegetables={row} places={3} withPrices />)
    await arrive()
    expect(onStage()).toEqual(['tomato', 'onion', 'carrot'])
    expect(says()).toBe('Namaste, Asha!')

    await nextTurn()
    // The tomato hops away while the spinach comes to its place.
    expect(onStage()).toEqual(['tomato', 'onion', 'carrot', 'spinach'])
    expect(container.querySelector('.animate-friend-leave [data-friend=tomato]')).toBeTruthy()
    expect(says()).toMatch(/^Onion₹40.*1 KG$/)
    expect(screen.getByTestId('friend-says').querySelector('.lucide-heart')).toBeTruthy()

    await nextTurn()
    expect(says()).toMatch(/^Carrot/)
    expect(screen.getByTestId('friend-says').querySelector('.lucide-heart')).toBeNull()
  })

  it('finds the vegetable in the shop when somebody taps on it', async () => {
    const pick = vi.fn()
    render(<GreetingFriends vegetables={row} places={3} onPick={pick} />)
    await arrive()
    fireEvent.click(screen.getByRole('button', { name: /Carrot/ }))
    expect(pick).toHaveBeenCalledWith(carrot)
  })

  it('greets without a name before the login, and stands still for who wants less movement', async () => {
    browser({ lessMovement: true })
    useAuthStore.setState({ user: null })
    render(<GreetingFriends vegetables={row} places={2} />)
    await arrive()
    const before = [says(), ...onStage()]
    expect(before).toEqual(['Namaste!', 'tomato', 'onion'])
    await nextTurn()
    expect([says(), ...onStage()]).toEqual(before)
  })

  it('shows nothing when there is nobody', () => {
    const { container } = render(<GreetingFriends vegetables={[]} places={3} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('beside the profile picture', () => {
  const stage = async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    })
    client.setQueryData(catalogKeys.publicList(), [tomato, onion, carrot, spinach, garlic])
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <ProfileCard />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await arrive()
    return onStage()
  }

  it('stand only the vegetables that this person likes', async () => {
    useFavouritesStore.setState({ ids: ['5', '3'] })
    expect(await stage()).toEqual(['carrot', 'garlic'])
  })

  it('stands the chosen picture first, with everybody else, until something is liked', async () => {
    useAuthStore.setState((s) => ({ user: { ...s.user!, avatar: 'carrot' } }))
    expect(await stage()).toEqual(['carrot', 'tomato', 'spinach'])
  })
})

describe('falling leaves', () => {
  it('are taken off the page when the last one is down', () => {
    const { container } = render(<FallingLeaves />)
    const leaves = [...container.children]
    expect(leaves).toHaveLength(4)
    // In jsdom, which knows no animations, React listens for the old name of this event.
    leaves.forEach((leaf) => fireEvent(leaf, new Event('webkitAnimationEnd', { bubbles: true })))
    expect(container).toBeEmptyDOMElement()
  })
})
