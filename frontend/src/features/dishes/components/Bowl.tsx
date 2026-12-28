import { useRef, useState, type ReactNode } from 'react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { FRIENDS } from '@/features/catalog/friends'
import { usePassingPhotos } from '@/features/catalog/usePassingPhotos'
import { Steam } from './Steam'

/** Somebody looks out from behind a bowl this often, and never from two bowls at the same moment. */
const PEEK_EVERY_MS = 7000
const PEEK_LATER_MS = 1700

/** A round bowl with something healthy in it. Now and then its vegetable waves from behind. */
export function Bowl({
  name,
  hint,
  price,
  slug,
  place,
  isHot = false,
  onOpen,
  'data-testid': testId,
  children,
}: {
  name: string
  hint: string
  price: string
  /** The vegetable that hides behind it. */
  slug?: string
  /** Where it stands on the shelf, from 0. */
  place: number
  isHot?: boolean
  onOpen: () => void
  'data-testid'?: string
  /** The photo that fills the bowl. */
  children: ReactNode
}) {
  const bowl = useRef<HTMLButtonElement>(null)
  const [isPeeking, setIsPeeking] = useState(false)
  const canPeek = slug !== undefined && slug in FRIENDS
  usePassingPhotos(
    bowl,
    canPeek ? () => setIsPeeking(true) : null,
    PEEK_EVERY_MS + (place % 5) * PEEK_LATER_MS,
  )
  return (
    <button
      ref={bowl}
      type="button"
      aria-haspopup="dialog"
      onClick={onOpen}
      data-testid={testId}
      className="group/bowl flex w-full flex-col items-center pt-7 text-center"
    >
      <span className="relative block w-full max-w-48">
        {canPeek && isPeeking && (
          <span
            onAnimationEnd={(event) => event.target === event.currentTarget && setIsPeeking(false)}
            className="animate-peek absolute -top-[19%] -right-[17%] block h-[62%]"
          >
            <VegetableFriend slug={slug} gesture="wave" className="h-full" />
          </span>
        )}
        <span className="relative block rounded-full bg-linear-to-br from-white via-[#f3ede1] to-[#cdbfa6] p-[5%] shadow-[0_14px_22px_-12px_rgb(0_0_0/0.55)] transition-transform duration-300 group-hover/bowl:-translate-y-1.5 group-hover/bowl:rotate-3">
          <span className="relative block aspect-square overflow-hidden rounded-full shadow-[inset_0_0_0_2px_rgb(0_0_0/0.18)]">
            {children}
            {isHot && <Steam className="absolute top-[6%] left-[18%] h-[50%] w-[64%]" />}
          </span>
        </span>
        <span className="price-tag absolute -bottom-2 left-1/2 -translate-x-1/2 bg-amber-300 py-1.5 pr-2.5 pl-4.5 leading-none text-[#2a1a0e] shadow-md">
          <MoneyDisplay
            trimZeroPaise
            value={price}
            className="font-display text-sm font-extrabold whitespace-nowrap"
          />
        </span>
      </span>
      <span className="font-organic text-foreground mt-4 line-clamp-2 leading-tight font-semibold break-words">
        {name}
      </span>
      <span className="text-foreground/70 mt-0.5 text-xs">{hint}</span>
    </button>
  )
}
