import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/features/auth/store'
import { VegetablePicks } from '@/features/catalog/components/VegetablePicks'
import { usePublicVegetables, useTrendingIds } from '@/features/catalog/hooks'
import { useCustomerOrders } from '@/features/orders/hooks'
import { buildUsualVegetables } from '@/features/orders/orderAgain'
import { useCartStore } from '../store'
import { TogetherSuggestions } from './TogetherSuggestions'

/** So many lines of each kind; more would hide the vegetables that are in the cart. */
const MOST = 4

/**
 * Below the cart: what this customer usually buys and has not put in it yet, and what others buy together with what is
 * in it. An empty cart shows what others buy this week to somebody without earlier orders, so it is never a dead end.
 */
export function CartIdeas({ isEmpty }: { isEmpty: boolean }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const items = useCartStore((s) => s.items)
  const catalog = usePublicVegetables().data ?? []
  const orders = useCustomerOrders(0, Boolean(user?.roles.includes('CUSTOMER'))).data ?? []
  const trending = useTrendingIds().data ?? []

  const isInCart = (id: number) => items.some((i) => i.vegetableId === String(id))
  const usual = buildUsualVegetables(orders, catalog, 8)
    .filter((v) => !isInCart(v.id))
    .slice(0, MOST)
  return (
    <>
      <VegetablePicks
        title={t(isEmpty ? 'shop.yourUsual' : 'cart.usualToo')}
        vegetables={usual}
        data-testid="cart-usual"
      />
      {!isEmpty && <TogetherSuggestions except={usual.map((v) => v.id)} />}
      {isEmpty && usual.length === 0 && (
        <VegetablePicks
          title={t('trending.title')}
          vegetables={catalog.filter((v) => trending.includes(v.id)).slice(0, MOST)}
          data-testid="cart-trending"
        />
      )}
    </>
  )
}
