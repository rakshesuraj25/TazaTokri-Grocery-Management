import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import i18n from '@/i18n'
import { deliveryApi } from '@/features/delivery/api'
import { SeeBagPhoto, TakeBagPhoto } from '@/features/delivery/components/BagPhoto'
import type { DeliveryOrder } from '@/features/delivery/types'
import { ApiRequestError } from '@/lib/api'
import * as crop from '@/lib/cropPhoto'

const ORDER: DeliveryOrder = {
  orderId: 77,
  deliveryStatus: 'OUT_FOR_DELIVERY',
  deliveryDate: '2026-12-27',
  address: '45 Test Road, Pune',
  pincode: '411004',
  customerName: 'Test Customer',
  customerPhone: '9000000003',
  paymentMethod: 'COD',
  amountToCollect: '240.00',
  items: [],
}
const PHOTO = new File(['a big photo'], 'IMG_0001.jpg', { type: 'image/jpeg' })

function show(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('a photo of the delivered bag', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('is made small, sent at once, and can be taken again', async () => {
    const user = userEvent.setup()
    const small = new Blob(['small'], { type: 'image/jpeg' })
    const shrink = vi.spyOn(crop, 'shrinkPhoto').mockResolvedValue(small)
    const sent = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(() => Promise.resolve(new Response('{}', { status: 201 })))
    show(<TakeBagPhoto order={ORDER} />)
    expect(screen.queryByText('Photo saved')).not.toBeInTheDocument()

    await user.upload(screen.getByLabelText('Take a photo'), PHOTO)
    expect(await screen.findByText('Photo saved')).toBeInTheDocument()
    expect(shrink).toHaveBeenCalledWith(PHOTO, 1000)
    const [address, request] = sent.mock.calls[0]
    expect(address).toContain('/api/delivery/orders/77/proof')
    expect(((request!.body as FormData).get('file') as File).size).toBe(small.size)

    await user.upload(screen.getByLabelText('Take another photo'), PHOTO)
    await waitFor(() => expect(sent).toHaveBeenCalledTimes(2))
  })

  it('tells the rider to go on when the photo cannot be sent', async () => {
    const user = userEvent.setup()
    vi.spyOn(deliveryApi, 'sendBagPhoto').mockRejectedValue(
      new ApiRequestError({ status: 0, message: 'Network error' }),
    )
    show(<TakeBagPhoto order={ORDER} />)
    await user.upload(screen.getByLabelText('Take a photo'), PHOTO)
    expect(await screen.findByRole('alert')).toHaveTextContent(/still finish the delivery/i)
    expect(screen.getByLabelText('Take a photo')).toBeEnabled()
  })

  it('opens for the shop, and leaves nothing behind when it is closed', async () => {
    const user = userEvent.setup()
    const load = vi.spyOn(deliveryApi, 'bagPhoto').mockResolvedValue('blob:bag')
    const forget = vi.fn()
    vi.stubGlobal('URL', Object.assign(URL, { revokeObjectURL: forget }))
    show(<SeeBagPhoto orderId={77} evidenceId={5} />)
    await user.click(screen.getByRole('button', { name: 'See photo' }))
    expect(await screen.findByRole('img', { name: /order #77/i })).toHaveAttribute(
      'src',
      'blob:bag',
    )
    expect(load).toHaveBeenCalledWith(77, 5)

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('img')).not.toBeInTheDocument())
    expect(forget).toHaveBeenCalledWith('blob:bag')
  })
})

describe('making a photo smaller', () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('tries again with a smaller picture when the first one is still heavy', async () => {
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: vi.fn() }),
    )
    vi.stubGlobal(
      'Image',
      class {
        src = ''
        naturalWidth = 4000
        naturalHeight = 3000
        decode = () => Promise.resolve()
      },
    )
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    const made: number[] = []
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
      this: HTMLCanvasElement,
      done,
    ) {
      made.push(this.width)
      done(new Blob([new Uint8Array(this.width >= 1600 ? 700_000 : 200_000)]))
    })
    expect((await crop.shrinkPhoto(PHOTO)).size).toBe(200_000)
    expect(made).toEqual([1600, 1200])

    made.length = 0
    await crop.shrinkPhoto(PHOTO, 1000)
    expect(made).toEqual([1000])
  })
})
