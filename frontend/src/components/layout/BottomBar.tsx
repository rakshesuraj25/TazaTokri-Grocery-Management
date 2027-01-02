import type { MouseEventHandler, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { dockBottom } from '@/lib/dock'
import { cn } from '@/lib/utils'

export interface BottomBarItem {
  label: string
  icon: ReactNode
  /** Without it the item is a button. */
  to?: string
  state?: object
  onClick?: MouseEventHandler
  onPointerEnter?: () => void
  active?: boolean
  /** How much waits there, or lies in the cart. */
  count?: number
  /** Something waits, but not here directly. */
  dot?: boolean
  /** The one thing people do most: a round button that stands out of the bar. */
  main?: boolean
  /** Vegetables fly to this item when they are added. */
  isCart?: boolean
  className?: string
}

interface BottomBarProps {
  label: string
  items: BottomBarItem[]
  /** Where it is hidden, such as `md:hidden`. The page then sets `--tabbar` to 0 there too. */
  className?: string
  testId?: string
}

/**
 * The main pages within reach of the thumb, below the woven edge of the top bar. The same bar for customers, staff, the
 * owner and riders. In the shop the customer's own tokri stands in the middle and fills.
 * Other bars stand on it with `bottom: var(--tabbar)`, which the layout sets.
 */
export function BottomBar({ label, items, className, testId }: BottomBarProps) {
  return (
    <nav
      ref={dockBottom}
      data-testid={testId}
      aria-label={label}
      className={cn(
        'bg-card fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_-10px_rgb(8_54_60/0.35)] print:hidden',
        className,
      )}
    >
      <div aria-hidden className="zari-thin" />
      <div className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col px-1.5">
        {items.map((item) => (
          <BarItem key={item.label} {...item} />
        ))}
      </div>
    </nav>
  )
}

function BarItem({
  label,
  icon,
  to,
  active,
  count = 0,
  dot,
  main,
  isCart,
  className,
  ...actions
}: BottomBarItem) {
  const look = cn(
    'group/item flex min-h-14 min-w-0 flex-col items-center justify-end gap-0.5 px-0.5 pt-1 pb-1.5 text-[11px] leading-tight transition-colors [&_svg]:size-5',
    active || isCart ? 'font-bold' : 'text-muted-foreground hover:text-primary font-medium',
    active ? 'text-rani' : isCart && 'text-foreground',
    main && 'text-primary font-bold',
    className,
  )
  const contents = (
    <>
      <span
        data-cart-target={isCart || undefined}
        className={cn(
          'relative flex items-center justify-center transition-[background-color,transform] duration-200',
          main
            ? 'bg-rani text-rani-foreground ring-card -mt-7 size-13 rounded-full shadow-md ring-4 group-active/item:scale-95 [&_svg]:size-6'
            : isCart
              ? '-mt-7 group-active/item:scale-95'
              : 'h-7 w-13 rounded-lg',
          !main && !isCart && active && 'bg-rani-light text-rani-ink',
        )}
      >
        {icon}
        {count > 0 && (
          <span
            key={count}
            className="animate-bump bg-rani text-rani-foreground money-num ring-card absolute -top-1 right-0 flex h-4.5 min-w-4.5 items-center justify-center rounded-full px-1 text-[10px] font-bold ring-2"
          >
            {count > 99 ? '99+' : count}
          </span>
        )}
        {dot && count === 0 && (
          <span
            data-testid="menu-dot"
            className="bg-tomato ring-card absolute top-0 right-2 size-2.5 rounded-full ring-2"
          />
        )}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  )
  return to ? (
    <Link to={to} aria-current={active ? 'page' : undefined} className={look} {...actions}>
      {contents}
    </Link>
  ) : (
    <button type="button" className={look} {...actions}>
      {contents}
    </button>
  )
}
