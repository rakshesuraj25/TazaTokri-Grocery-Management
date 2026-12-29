import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import {
  Bike,
  CalendarDays,
  IndianRupee,
  Menu,
  Package,
  ShoppingCart,
  Warehouse,
  type LucideIcon,
} from 'lucide-react'
import { preloadStaffPage } from '@/app/staffPages'
import { useAuthStore } from '@/features/auth/store'
import { useWaitingWork } from '@/features/orders/waitingWork'
import { BottomBar } from './BottomBar'

type Tab = [to: string, name: string, icon: LucideIcon]

const ORDERS: Tab = ['/staff/orders', 'orders', Package]
const SELL: Tab = ['/staff/sale', 'sell', ShoppingCart]
const OWNER_TABS: Tab[] = [
  ['/staff/dashboard', 'today', CalendarDays],
  ORDERS,
  SELL,
  ['/staff/price-suggestions', 'prices', IndianRupee],
]
const STAFF_TABS: Tab[] = [
  ORDERS,
  ['/staff/riders', 'riders', Bike],
  SELL,
  ['/staff/stock', 'stock', Warehouse],
]

interface StaffBottomBarProps {
  menuOpen: boolean
  onOpenMenu: () => void
}

/** On a phone: the four pages this person needs most, and the menu with all others. */
export function StaffBottomBar({ menuOpen, onOpenMenu }: StaffBottomBarProps) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER'))
  const tabs = isOwner ? OWNER_TABS : STAFF_TABS
  const waiting = useWaitingWork()
  const isOpen = (to: string) => pathname === to || pathname.startsWith(`${to}/`)

  return (
    <BottomBar
      testId="staff-mobile-nav"
      label={t('bar.main')}
      className="md:hidden"
      items={[
        ...tabs.map(([to, name, Icon]) => ({
          to,
          label: t(`bar.${name}`),
          icon: <Icon aria-hidden />,
          active: isOpen(to),
          main: to === SELL[0],
          count: waiting.find((work) => work.to === to)?.count,
          onPointerEnter: () => preloadStaffPage(to),
        })),
        {
          label: t('bar.menu'),
          icon: <Menu aria-hidden />,
          onClick: onOpenMenu,
          active: menuOpen || !tabs.some(([to]) => isOpen(to)),
          dot: waiting.some((work) => !tabs.some(([to]) => to === work.to)),
        },
      ]}
    />
  )
}
