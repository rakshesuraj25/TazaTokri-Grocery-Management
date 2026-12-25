import { create } from 'zustand'

/** One photo on its way from a product to the cart, in screen pixels. */
export interface Flight {
  id: number
  src: string
  left: number
  top: number
  size: number
  dx: number
  dy: number
}

export const useFlights = create<{ flights: Flight[]; land: (id: number) => void }>((set) => ({
  flights: [],
  land: (id) => set((s) => ({ flights: s.flights.filter((flight) => flight.id !== id) })),
}))

let lastId = 0
const LARGEST = 120

/** Sends the photo inside `card` to the cart button. Does nothing for people who asked for less movement. */
export function flyToCart(card: HTMLElement | null) {
  if (!card || typeof window.matchMedia !== 'function') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const photo = card.querySelector('img')
  // Two cart buttons on a phone; the last one is in the menu at the bottom, near the thumb.
  const cart = [...document.querySelectorAll('[data-cart-target]')]
    .filter((el) => el.getClientRects().length > 0)
    .at(-1)
  const src = photo?.currentSrc || photo?.src
  if (!photo || !src || !cart) return

  const from = photo.getBoundingClientRect()
  const to = cart.getBoundingClientRect()
  const size = Math.min(LARGEST, from.width, from.height)
  const left = from.left + (from.width - size) / 2
  const top = from.top + (from.height - size) / 2
  const flight: Flight = {
    id: ++lastId,
    src,
    left,
    top,
    size,
    dx: to.left + to.width / 2 - (left + size / 2),
    dy: to.top + to.height / 2 - (top + size / 2),
  }
  useFlights.setState((s) => ({ flights: [...s.flights, flight] }))
}
