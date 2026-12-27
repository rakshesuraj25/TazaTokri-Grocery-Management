import { useCallback, useEffect, useRef, type MouseEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'

const PANELS = ['veg', 'dish', 'cart'] as const
export type ShopPanel = (typeof PANELS)[number]

/** The panel in this part of an address: one at a time, whatever somebody types there. */
const panelIn = (params: URLSearchParams) => PANELS.find((panel) => params.has(panel))

/**
 * Is a panel open, or just being opened? The address knows it at once. A slow phone draws the panel only after the
 * second tap of a double tap, which would open it once more.
 */
const isPanelOpen = () => Boolean(panelIn(new URLSearchParams(window.location.search)))

/** Where a link to the cart leads: on the shop itself the cart opens in place, and "back" closes it again. */
export const cartLink = (isInShop: boolean) =>
  isInShop
    ? {
        to: '?cart=1',
        state: { panel: true },
        onClick: (event: MouseEvent) => {
          if (isPanelOpen()) event.preventDefault()
        },
      }
    : { to: '/shop?cart=1' }

/**
 * Which panel of the shop is open stands in the address (`/shop?veg=9`): the back button of a phone closes the panel
 * instead of leaving the shop, and the address can be sent to somebody.
 */
export function useShopPanel() {
  const navigate = useNavigate()
  const { key, search, state } = useLocation()
  const params = new URLSearchParams(search)
  const current = panelIn(params)
  /** Opened from the shop, so the page before this one is the shop without the panel. */
  const openedHere = Boolean((state as { panel?: boolean } | null)?.panel)
  /** The second tap of a double tap on the cross must not go back once more, out of the shop. */
  const isClosing = useRef(false)
  useEffect(() => {
    isClosing.current = false
  }, [key])

  const open = useCallback(
    (panel: ShopPanel, id: string | number = 1) => {
      const next = `?${panel}=${id}`
      if (window.location.search === next) return
      void navigate(
        { search: next },
        isPanelOpen() ? { replace: true } : { state: { panel: true } },
      )
    },
    [navigate],
  )

  return {
    veg: current === 'veg' ? params.get('veg') : null,
    dish: current === 'dish' ? params.get('dish') : null,
    cart: current === 'cart',
    open,
    /** Another panel in the place of this one: "back" still leads to the shop. */
    swap: (panel: ShopPanel, id: string | number) =>
      void navigate({ search: `?${panel}=${id}` }, { state: { panel: openedHere }, replace: true }),
    close: () => {
      if (isClosing.current) return
      isClosing.current = true
      void (openedHere ? navigate(-1) : navigate({ search: '' }, { replace: true }))
    },
  }
}
