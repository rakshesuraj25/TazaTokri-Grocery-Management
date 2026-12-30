import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { catalogApi } from '@/features/catalog/api'
import CatalogImagesPage from '@/features/catalog/pages/CatalogImagesPage'
import { DishPhoto } from '@/features/dishes/components/DishPhoto'
import { DISH_PHOTOS } from '@/features/dishes/dishPhotos'
import { DISHES } from '@/features/dishes/dishes'
import { dishPhotosApi } from '@/features/dishes/ownPhotos'
import i18n from '@/i18n'
import * as crop from '@/lib/cropPhoto'

const own = (dish: string, time = Date.now()) => `/api/public/dishes/${dish}/photo?v=${time}`
const pohe = DISHES.find((d) => d.id === 'pohe')!
const withoutPhoto = DISHES.find((d) => !DISH_PHOTOS[d.id])!

function show(ui: React.ReactNode, at = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} }),
  )
  vi.spyOn(catalogApi, 'listVegetables').mockResolvedValue([])
})
afterEach(() => vi.restoreAllMocks())

describe("the shop's own photo of a dish", () => {
  it('keeps the present photo until there is an own one', async () => {
    const list = vi.spyOn(dishPhotosApi, 'list').mockResolvedValue({})
    show(<DishPhoto dish={pohe} slugs={['onion']} />)
    await waitFor(() => expect(list).toHaveBeenCalled())
    expect(screen.getByTestId('dish-photo')).toHaveAttribute('src', '/dishes/small/pohe.webp')
  })

  it('shows the own photo, and the present one again when it does not load', async () => {
    vi.spyOn(dishPhotosApi, 'list').mockResolvedValue({ pohe: own('pohe', 7) })
    show(<DishPhoto big dish={pohe} slugs={['onion']} />)
    const src = () => screen.getByTestId('dish-photo').getAttribute('src')
    await waitFor(() => expect(src()).toMatch(/\/api\/public\/dishes\/pohe\/photo\?v=7$/))
    fireEvent.error(screen.getByTestId('dish-photo'))
    expect(src()).toBe('/dishes/pohe.webp')
    fireEvent.error(screen.getByTestId('dish-photo'))
    expect(screen.queryByTestId('dish-photo')).not.toBeInTheDocument()
  })

  it('gives a dish without a photo its first one', async () => {
    vi.spyOn(dishPhotosApi, 'list').mockResolvedValue({ [withoutPhoto.id]: own(withoutPhoto.id) })
    show(<DishPhoto dish={withoutPhoto} slugs={['onion']} />)
    expect(await screen.findByTestId('dish-photo')).toBeInTheDocument()
  })

  it('takes a photo of a dish and removes it again', async () => {
    const small = new Blob(['small'], { type: 'image/jpeg' })
    vi.spyOn(dishPhotosApi, 'list').mockResolvedValue({})
    vi.spyOn(crop, 'cutDishPhoto').mockResolvedValue(small)
    const save = vi.spyOn(dishPhotosApi, 'save').mockResolvedValue({ pohe: own('pohe') })
    const remove = vi.spyOn(dishPhotosApi, 'remove').mockResolvedValue({})
    const user = userEvent.setup()
    show(<CatalogImagesPage />, '/staff/catalog/images')

    await user.click(screen.getByRole('tab', { name: 'Dishes' }))
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(DISHES.length)
    await user.type(screen.getByPlaceholderText('Search by name...'), 'batata pohe')
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)

    await user.upload(
      screen.getByLabelText(`Take a photo of ${pohe.nameEn}`),
      new File(['made-up photo'], 'IMG_1.jpg', { type: 'image/jpeg' }),
    )
    expect(screen.getByText('Move the photo until the dish fills the square.')).toBeVisible()
    const img = screen.getByTestId('photo-window').querySelector('img')!
    Object.defineProperty(img, 'naturalWidth', { value: 4000 })
    Object.defineProperty(img, 'naturalHeight', { value: 3000 })
    fireEvent.load(img)
    await user.click(screen.getByRole('button', { name: 'Use this photo' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith('pohe', small))
    expect(await screen.findByRole('button', { name: /^Photo of today \(1\)/ })).toBeVisible()

    await user.click(screen.getByRole('button', { name: `Remove own photo of ${pohe.nameEn}` }))
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove own photo' }),
    )
    await waitFor(() => expect(remove).toHaveBeenCalledWith('pohe'))
    expect(await screen.findByRole('button', { name: /^Photo of today \(0\)/ })).toBeVisible()
  })
})
