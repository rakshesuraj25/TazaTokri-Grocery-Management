import { readFileSync } from 'node:fs'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useCartStore } from '@/features/cart/store'
import type { PublicVegetable } from '@/features/catalog/types'
import { chefApi } from '@/features/chef/api'
import { ChefPanel } from '@/features/chef/components/ChefPanel'
import { useCookTimers } from '@/features/chef/cookTimer'
import { kitchenAmount, potFor, vegetableAmount } from '@/features/chef/kitchen'
import type { ChefPageDto, KitchenUnit, Recipe } from '@/features/chef/types'
import { bySlug, dishById } from '@/features/dishes/dishPlan'
import { DISHES } from '@/features/dishes/dishes'
import { MOST_PEOPLE, usePeople } from '@/features/dishes/people'
import i18n from '@/i18n'

const veg = (id: number, nameEn: string, baseUnit = 'KG') =>
  ({
    id,
    nameEn,
    category: 'Everyday',
    baseUnit,
    pricePerUnit: '40.00',
    inStock: true,
    availableStock: '20',
    options: [
      {
        unitId: id * 10,
        label: baseUnit === 'KG' ? '500g' : '1 bunch',
        quantityInBaseUnit: baseUnit === 'KG' ? '0.5' : '1',
        price: '20.00',
        defaultOption: true,
      },
    ],
  }) as PublicVegetable
const SHOP = bySlug([
  veg(1, 'Onion'),
  veg(2, 'Potato'),
  veg(3, 'Tomato'),
  veg(4, 'Spinach (Palak)', 'BUNCH'),
])

const OURS: Recipe = {
  dish: 'batata-bhaji',
  ai: false,
  steps: [
    { text: 'Boil the potatoes.', minutes: 14 },
    { text: 'Fry the onion.', minutes: 5 },
  ],
  tip: 'Mash a few cubes.',
  menu: [
    { id: 'puri', name: 'Puri', why: null },
    { id: 'dal-palak', name: null, why: null },
  ],
}
const BY_AI: Recipe = {
  ...OURS,
  ai: true,
  steps: [{ text: 'Boil the potatoes for your family.', minutes: 12 }],
}
const PAGE: ChefPageDto = {
  recipe: OURS,
  home: [
    { item: 'oil', name: 'Oil', amount: 2, unit: 'tbsp' },
    { item: 'salt', name: 'Salt', amount: null, unit: null },
  ],
  chefIsIn: true,
}

const open = (page: 'menu' | 'recipe', isLoading = false) => {
  const calls = { onOpenDish: vi.fn(), onOpenRecipe: vi.fn(), onClose: vi.fn() }
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ChefPanel
        page={page}
        dish={page === 'recipe' ? dishById('batata-bhaji') : undefined}
        vegetables={isLoading ? new Map() : SHOP}
        isLoading={isLoading}
        {...calls}
      />
    </QueryClientProvider>,
  )
  return { panel: within(screen.getByRole('dialog')), ...calls }
}

beforeEach(async () => {
  vi.restoreAllMocks()
  localStorage.clear()
  await i18n.changeLanguage('en')
  useCartStore.getState().clearCart()
  useCookTimers.setState({ timers: [] })
  usePeople.setState({ people: 4, portion: 'NORMAL', spice: 'MEDIUM', plain: false, quick: false })
})

describe('the recipe book on the server', () => {
  const book = JSON.parse(
    readFileSync('../backend/src/main/resources/chef/recipe-book.json', 'utf8'),
  ) as {
    sides: Record<string, unknown>
    recipes: Record<string, { with: string[] }>
  }

  it('has a recipe for every dish of the shop, and no other', () => {
    expect(Object.keys(book.recipes).sort()).toEqual(DISHES.map((dish) => dish.id).sort())
  })

  it('only puts on the menu what the app can show', () => {
    for (const [id, recipe] of Object.entries(book.recipes)) {
      for (const other of recipe.with) {
        expect(other in book.sides || dishById(other) !== undefined, `${id}: ${other}`).toBe(true)
        expect(other).not.toBe(id)
      }
    }
  })
})

describe('how much to take', () => {
  const take = (amount: number | null, unit: KitchenUnit | null, servings: number) =>
    kitchenAmount({ item: 'x', name: 'X', amount, unit }, servings, i18n.t)?.replace('\u00A0', ' ')

  it.each([
    [1, 'tsp', 4, '1 tsp'],
    [1, 'tsp', 2, '½ tsp'],
    [0.5, 'tsp', 2, '¼ tsp'],
    [2, 'tsp', 6, '1 tbsp'],
    [2, 'tbsp', 4, '2 tbsp'],
    [1, 'cup', 2, '½ cup'],
    [1.5, 'cup', 8, '3 cups'],
    [100, 'g', 5, '130 g'],
    [1, 'piece', 2, '1'],
    [1, 'pinch', 2, '1 pinch'],
    [1, 'pinch', 12, '3 pinches'],
  ] as const)('%s %s for four is, for %s, %s', (amount, unit, servings, text) => {
    expect(take(amount, unit, servings)).toBe(text)
  })

  it('says nothing about what goes in to taste', () => {
    expect(take(null, null, 4)).toBeUndefined()
  })

  it('measures vegetables the way the shop sells them', () => {
    expect(vegetableAmount(['potato', 0.5, 5], SHOP.get('potato'), 4, i18n.t)).toMatch(/^500\s?g$/)
    expect(vegetableAmount(['potato', 0.5, 5], SHOP.get('potato'), 12, i18n.t)).toMatch(/1\.5/)
    expect(vegetableAmount(['spinach', 0.5, 2], SHOP.get('spinach'), 5, i18n.t)).toMatch(/^3/)
  })

  it('writes a new recipe for another size of pot only', () => {
    const pots = Array.from({ length: MOST_PEOPLE }, (_, i) => potFor(i + 1))
    expect(pots).toEqual([2, 2, 4, 4, 4, 8, 8, 8, 12, 12, 12, 12])
  })
})

describe('a recipe', () => {
  it('comes from our own book when the AI is not there', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue({ ...PAGE, chefIsIn: false })
    const ask = vi.spyOn(chefApi, 'forYou')
    const { panel, onOpenDish } = open('recipe')
    expect(await panel.findByText('Boil the potatoes.')).toBeInTheDocument()
    expect(panel.getByText('From our own recipe book')).toBeInTheDocument()
    expect(ask).not.toHaveBeenCalled()
    // What the cook needs, and what makes it a full meal.
    expect(panel.getByRole('checkbox', { name: /Oil.*2\stbsp/ })).toBeInTheDocument()
    expect(panel.getByRole('checkbox', { name: /Salt.*to taste/ })).toBeInTheDocument()
    expect(panel.getByTestId('chef-menu')).toHaveTextContent('Puri')
    fireEvent.click(panel.getByTestId('menu-dal-palak'))
    expect(onOpenDish).toHaveBeenCalledWith('dal-palak')
  })

  it('is written by the AI for this family, from choices only', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue(PAGE)
    const ask = vi.spyOn(chefApi, 'forYou').mockResolvedValue(BY_AI)
    const { panel } = open('recipe')
    expect(await panel.findByText('Boil the potatoes for your family.')).toBeInTheDocument()
    expect(panel.getByText(/^AI wrote this for you/)).toBeInTheDocument()
    expect(ask).toHaveBeenCalledTimes(1)
    expect(ask).toHaveBeenLastCalledWith({
      dish: 'batata-bhaji',
      lang: 'en',
      people: 4,
      spice: 'MEDIUM',
      plain: false,
      quick: false,
    })

    // Five eat from the same pot as four; six do not.
    fireEvent.click(panel.getByRole('button', { name: 'Increase' }))
    expect(ask).toHaveBeenCalledTimes(1)
    fireEvent.click(panel.getByRole('button', { name: 'Increase' }))
    await waitFor(() =>
      expect(ask).toHaveBeenLastCalledWith(expect.objectContaining({ people: 8 })),
    )
    fireEvent.click(panel.getByRole('button', { name: 'Spicy' }))
    fireEvent.click(panel.getByRole('button', { name: 'No onion or garlic' }))
    await waitFor(() =>
      expect(ask).toHaveBeenLastCalledWith(expect.objectContaining({ spice: 'HOT', plain: true })),
    )
  })

  it('does not keep anybody waiting for the AI', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue(PAGE)
    let answer: (recipe: Recipe) => void = () => {}
    vi.spyOn(chefApi, 'forYou').mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const { panel } = open('recipe')
    expect(await panel.findByTestId('chef-at-work')).toBeInTheDocument()
    expect(panel.getByRole('button', { name: 'Start cooking' })).toBeDisabled()

    fireEvent.click(panel.getByRole('button', { name: 'Show the usual recipe now' }))
    expect(panel.getByText('Boil the potatoes.')).toBeInTheDocument()
    expect(panel.getByRole('button', { name: 'Start cooking' })).toBeEnabled()

    // It never changes what somebody is reading; it only says that it is there.
    answer(BY_AI)
    fireEvent.click(await panel.findByRole('button', { name: /Your own recipe is ready/ }))
    expect(panel.getByText('Boil the potatoes for your family.')).toBeInTheDocument()
  })

  it('stays our own when the AI fails', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue(PAGE)
    vi.spyOn(chefApi, 'forYou').mockRejectedValue(new Error('no network'))
    const { panel } = open('recipe')
    expect(await panel.findByText('Boil the potatoes.')).toBeInTheDocument()
    expect(panel.getByText('From our own recipe book')).toBeInTheDocument()
  })

  it('leads through the cooking, one step at a time', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue({ ...PAGE, chefIsIn: false })
    const { panel } = open('recipe')
    fireEvent.click(await panel.findByRole('button', { name: 'Start cooking' }))
    expect(panel.getByTestId('cook-step')).toHaveTextContent('Step 1 of 2')
    fireEvent.click(panel.getByRole('button', { name: 'Timer: 14 min' }))
    expect(panel.getByRole('button', { name: 'Stop the timer' })).toHaveTextContent('14:00')
    fireEvent.click(panel.getByRole('button', { name: 'Next' }))
    expect(panel.getByTestId('cook-step')).toHaveTextContent('Fry the onion.')
    fireEvent.click(panel.getByRole('button', { name: 'Done!' }))
    expect(panel.getByTestId('cook-done')).toHaveTextContent('Enjoy your meal!')
    // The clock of the first step goes on.
    expect(useCookTimers.getState().timers).toMatchObject([{ dish: 'batata-bhaji', step: 0 }])
  })

  it('helps when something went wrong', async () => {
    vi.spyOn(chefApi, 'page').mockResolvedValue({ ...PAGE, chefIsIn: false })
    const { panel } = open('recipe')
    fireEvent.click(await panel.findByRole('button', { name: 'Too salty' }))
    expect(panel.getByText(/boiled potato/)).toBeInTheDocument()
  })
})

describe('the menu of the Chef', () => {
  it('starts with what the cart is good for', () => {
    useCartStore.getState().addItem({
      vegetableId: '4',
      unitId: '40',
      count: 1,
      nameEn: 'Spinach (Palak)',
      unitLabel: '1 bunch',
      pricePerUnit: '20.00',
      quantityInBaseUnit: '1',
    })
    const { panel, onOpenDish } = open('menu')
    expect(panel.getByRole('button', { name: 'From my tokri' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(panel.queryByTestId('menu-batata-bhaji')).toBeNull()
    fireEvent.click(panel.getByTestId('menu-dal-palak'))
    expect(onOpenDish).toHaveBeenCalledWith('dal-palak')
  })

  it('finds a dish by its name in any language, and says so when it cannot be cooked today', () => {
    const { panel } = open('menu')
    const search = panel.getByRole('searchbox', { name: 'Search a dish' })
    fireEvent.change(search, { target: { value: 'बटाटा' } })
    expect(panel.getByTestId('menu-batata-bhaji')).toBeInTheDocument()
    fireEvent.change(search, { target: { value: 'bhendi' } })
    expect(panel.getByText(/can't cook this today/)).toBeInTheDocument()
  })

  it('waits for the vegetables before it says what cannot be cooked', () => {
    const { panel } = open('menu', true)
    expect(panel.getByRole('status', { name: 'Loading...' })).toBeInTheDocument()
    expect(panel.queryByText(/can't cook this today/)).toBeNull()
  })

  it('surprises with a dish that can be cooked today', () => {
    const { panel, onOpenDish } = open('menu')
    fireEvent.click(panel.getByRole('button', { name: 'Surprise me' }))
    expect(dishById(onOpenDish.mock.calls[0][0] as string)).toBeDefined()
  })
})
