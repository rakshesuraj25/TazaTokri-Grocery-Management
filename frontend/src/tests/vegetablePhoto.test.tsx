import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { VegetableImage } from '@/components/VegetableImage'
import { catalogApi } from '@/features/catalog/api'
import { PhotoSigns } from '@/features/catalog/components/PhotoSigns'
import CatalogImagesPage from '@/features/catalog/pages/CatalogImagesPage'
import VegetableFormPage from '@/features/catalog/pages/VegetableFormPage'
import type { PublicVegetable, VegetableResponse } from '@/features/catalog/types'
import { resolveVegetableImage } from '@/features/catalog/vegetableImages'
import i18n from '@/i18n'
import * as crop from '@/lib/cropPhoto'
import { isPhotoOfToday, ownPhotoTakenAt } from '@/lib/ownPhoto'

const DAY = 24 * 60 * 60_000
const own = (time: number) => `/api/public/vegetables/2/photo?v=${time}`
const tomato = (imageUrl: string | null = null) =>
  ({
    id: 2,
    nameEn: 'Tomato',
    nameMr: 'टोमॅटो',
    nameHi: 'टमाटर',
    imageUrl,
    categoryId: 1,
    categoryName: 'Vegetables',
    baseUnit: 'KG',
    active: true,
    available: true,
    units: [{ id: 1, label: '1 kg', quantityInBaseUnit: 1, defaultOption: true }],
  }) as VegetableResponse
const file = new File(['made-up photo'], 'IMG_1.jpg', { type: 'image/jpeg' })
const small = new Blob(['small'], { type: 'image/jpeg' })

function show(ui: React.ReactNode, at = '/') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

/** jsdom does not read photos, so the test says that it has arrived. */
async function photoArrives() {
  const img = (await screen.findByTestId('photo-window')).querySelector('img')!
  Object.defineProperty(img, 'naturalWidth', { value: 3000 })
  Object.defineProperty(img, 'naturalHeight', { value: 4000 })
  fireEvent.load(img)
}

beforeEach(async () => {
  await i18n.changeLanguage('en')
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL: () => {} }),
  )
  vi.spyOn(catalogApi, 'listCategories').mockResolvedValue([])
})
afterEach(() => vi.restoreAllMocks())

describe("the shop's own photo of a vegetable", () => {
  it('knows the day of a photo, in the time of the shop', () => {
    expect(ownPhotoTakenAt('https://example.com/a.jpg')).toBeNull()
    expect(ownPhotoTakenAt(null)).toBeNull()
    expect(isPhotoOfToday(own(Date.now()))).toBe(true)
    expect(isPhotoOfToday(own(Date.now() - DAY))).toBe(false)
    expect(resolveVegetableImage('Tomato', own(5))).toMatch(
      /\/api\/public\/vegetables\/2\/photo\?v=5$/,
    )
  })

  it('takes a photo with the camera, saves the square, and shows it as the photo of today', async () => {
    const list = vi.spyOn(catalogApi, 'listVegetables').mockResolvedValue([tomato()])
    const cut = vi.spyOn(crop, 'cutVegetablePhoto').mockResolvedValue(small)
    const save = vi.spyOn(catalogApi, 'savePhoto').mockResolvedValue(tomato(own(Date.now())))
    const user = userEvent.setup()
    show(<CatalogImagesPage />)

    const camera = await screen.findByLabelText('Take a photo of Tomato')
    expect(camera).toHaveAttribute('capture', 'environment')
    expect(screen.queryByRole('button', { name: /Remove own photo/ })).not.toBeInTheDocument()
    await user.upload(camera, file)
    expect(screen.getByRole('button', { name: 'Use this photo' })).toBeDisabled()
    await photoArrives()

    list.mockResolvedValue([tomato(own(Date.now()))])
    await user.click(screen.getByRole('button', { name: 'Use this photo' }))
    await waitFor(() => expect(save).toHaveBeenCalledWith(2, small))
    const box = cut.mock.calls[0][1]
    expect(box.left).toBeCloseTo(0)
    expect(box.top).toBeCloseTo(0.125) // the middle of a tall photo
    expect(await screen.findByRole('button', { name: 'Remove own photo of Tomato' })).toBeVisible()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Photo of today/ }))
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1)
  })

  it('takes a photo from the gallery, and says when a file is no photo', async () => {
    vi.spyOn(catalogApi, 'listVegetables').mockResolvedValue([tomato()])
    const user = userEvent.setup()
    show(<CatalogImagesPage />)
    const gallery = await screen.findByLabelText('Choose a photo of Tomato')
    expect(gallery).not.toHaveAttribute('capture')
    await user.upload(gallery, file)
    fireEvent.error((await screen.findByTestId('photo-window')).querySelector('img')!)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('removes the own photo only after a second look', async () => {
    vi.spyOn(catalogApi, 'listVegetables').mockResolvedValue([tomato(own(Date.now() - DAY))])
    const remove = vi.spyOn(catalogApi, 'removePhoto').mockResolvedValue(tomato())
    const user = userEvent.setup()
    show(<CatalogImagesPage />)
    expect(await screen.findByText(/^Own photo, /)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Remove own photo of Tomato' }))
    expect(remove).not.toHaveBeenCalled()
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Remove own photo' }),
    )
    await waitFor(() => expect(remove).toHaveBeenCalledWith(2))
  })

  it('keeps what was typed in the form when a new photo arrives', async () => {
    const get = vi.spyOn(catalogApi, 'getVegetable').mockResolvedValue(tomato())
    vi.spyOn(crop, 'cutVegetablePhoto').mockResolvedValue(small)
    vi.spyOn(catalogApi, 'savePhoto').mockResolvedValue(tomato(own(Date.now())))
    const user = userEvent.setup()
    show(
      <Routes>
        <Route path="/staff/catalog/:id" element={<VegetableFormPage />} />
      </Routes>,
      '/staff/catalog/2',
    )
    const marathi = await screen.findByDisplayValue('टोमॅटो')
    expect(screen.getByLabelText(/Photo link/)).toBeInTheDocument()
    await user.type(marathi, ' लाल')
    await user.upload(screen.getByLabelText('Choose a photo of Tomato'), file)
    await photoArrives()
    get.mockResolvedValue(tomato(own(Date.now())))
    await user.click(screen.getByRole('button', { name: 'Use this photo' }))
    await waitFor(() => expect(screen.queryByLabelText(/Photo link/)).not.toBeInTheDocument())
    expect(screen.getByDisplayValue('टोमॅटो लाल')).toBeInTheDocument()
  })

  it('shows our standard photo when the own photo does not load, and then the drawing', () => {
    const { container } = render(
      <MemoryRouter>
        <VegetableImage nameEn="Tomato" imageUrl={own(5)} />
      </MemoryRouter>,
    )
    const img = () => container.querySelector('img')
    fireEvent.error(img()!)
    expect(img()).toHaveAttribute('src', '/vegetables/tomato.jpg')
    fireEvent.error(img()!)
    expect(img()).toBeNull()
  })

  it('tells customers when a photo is from today', () => {
    const veg = { id: 2, nameEn: 'Tomato', options: [], imageUrl: own(Date.now()) }
    const { rerender } = render(<PhotoSigns vegetable={veg as unknown as PublicVegetable} />)
    expect(screen.getByText("Today's photo")).toBeInTheDocument()
    rerender(
      <PhotoSigns
        vegetable={{ ...veg, imageUrl: own(Date.now() - DAY) } as unknown as PublicVegetable}
      />,
    )
    expect(screen.queryByText("Today's photo")).not.toBeInTheDocument()
  })
})
