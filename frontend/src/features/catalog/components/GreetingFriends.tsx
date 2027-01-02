import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Heart } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { firstName } from '@/features/auth/greeting'
import { useAuthStore } from '@/features/auth/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { useFavouritesStore } from '../favouritesStore'
import { sortPublicOptions } from '../shopHelpers'
import type { PublicVegetable } from '../types'
import { usePassingPhotos } from '../usePassingPhotos'
import { vegetableSlug } from '../vegetableImages'
import { VegetableFriend, type Gesture } from './VegetableFriend'

/** Each vegetable speaks this long. Then it hops away and the next one comes. */
const SPEAK_MS = 3800
const GESTURES: Gesture[] = ['namaste', 'wave', 'cheer', 'wave']

/**
 * Vegetables with a face stand next to each other and greet, one after the other. Whoever has spoken makes room for the
 * next, so in time everybody comes. In the shop a tap on one finds it.
 */
export function GreetingFriends({
  vegetables,
  places: wanted,
  withPrices = false,
  onPick,
  className,
}: {
  /** Who comes, in this order. */
  vegetables: PublicVegetable[]
  /** How many stand there at the same time. A single one greets with its hands only. */
  places: number
  withPrices?: boolean
  onPick?: (vegetable: PublicVegetable) => void
  className?: string
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const places = Math.min(wanted, vegetables.length)
  const row = useRef<HTMLDivElement>(null)
  const [turn, setTurn] = useState(0)
  /** With fewer vegetables than places everybody stays, and they only take turns to speak. */
  const moves = vegetables.length > wanted

  usePassingPhotos(row, vegetables.length > 1 ? () => setTurn((now) => now + 1) : null, SPEAK_MS)
  useEyesOnMouse(row)

  if (places === 0) return null
  const who = (n: number) => vegetables[n % vegetables.length]
  const speaker = turn % places
  // The one that has just spoken leaves while the next one comes to its place.
  const here = moves
    ? Array.from({ length: places + 1 }, (_, i) => turn - 1 + i).filter((n) => n >= 0)
    : Array.from({ length: places }, (_, i) => i)

  return (
    <div ref={row} className={cn('absolute inset-0 overflow-hidden', className)}>
      {here.map((n) => {
        const vegetable = who(n)
        const place = n % places
        const leaves = moves && n < turn
        const props = {
          className: cn(
            'absolute bottom-0 h-[86%] max-h-48 [container-type:size]',
            leaves && 'animate-friend-leave',
          ),
          style: {
            width: `${100 / places}%`,
            left: `${(100 / places) * place}%`,
            // The others look at the one who speaks, and everybody looks at the mouse when there is one.
            '--look-x': `var(--mouse-x, ${Math.sign(speaker - place)})`,
            '--look-y': 'var(--mouse-y, 0)',
          } as CSSProperties,
          children: (
            <VegetableFriend
              slug={vegetableSlug(vegetable.nameEn)}
              gesture={place === speaker && !leaves ? GESTURES[turn % GESTURES.length] : 'rest'}
              className={cn(
                // Wider than its place: arms may reach in front of a neighbour.
                'absolute bottom-0.5 left-1/2 w-[min(112cqw,94cqh)] -translate-x-1/2',
                places > 1 && 'w-[min(128cqw,94cqh)]',
                moves && n >= places && !leaves && 'animate-friend-enter',
              )}
            />
          ),
        }
        return onPick && !leaves ? (
          <button
            key={n}
            type="button"
            aria-label={t('shop.friends.show', { name: name(vegetable) })}
            onClick={() => onPick(vegetable)}
            {...props}
            className={cn(
              props.className,
              'rounded-xl focus-visible:outline-offset-[-3px] focus-visible:outline-white',
            )}
          />
        ) : (
          <span key={n} aria-hidden {...props} />
        )
      })}
      {places > 1 && (
        <Bubble key={turn} place={speaker} places={places}>
          {turn === 0 ? <Hello /> : <About vegetable={who(turn)} withPrice={withPrices} />}
        </Bubble>
      )}
      {/* The next picture is here before its turn. */}
      <img hidden alt="" src={`/friends/${vegetableSlug(who(turn + places).nameEn)}.webp`} />
    </div>
  )
}

function Bubble({
  place,
  places,
  children,
}: {
  place: number
  places: number
  children: ReactNode
}) {
  return (
    <div
      aria-hidden
      data-testid="friend-says"
      className={cn(
        'animate-grow-in pointer-events-none absolute inset-x-2 top-2 flex',
        place === places - 1 ? 'justify-end' : place > 0 && 'justify-center',
      )}
      style={{ transformOrigin: `${((place + 0.5) / places) * 100}% 100%` }}
    >
      <span
        className="border-t-card in-[.on-green]:border-t-foreground absolute -bottom-1.5 size-0 -translate-x-1/2 border-x-7 border-t-8 border-x-transparent"
        style={{ left: `${((place + 0.5) / places) * 100}%` }}
      />
      <p className="bg-card text-foreground in-[.on-green]:bg-foreground in-[.on-green]:text-background min-w-0 rounded-xl px-3 py-1.5 text-center text-xs leading-snug font-bold shadow-md lg:text-sm">
        {children}
      </p>
    </div>
  )
}

function Hello() {
  const { t } = useTranslation()
  const person = firstName(useAuthStore((s) => s.user?.fullName))
  return person ? t('shop.friends.hello', { name: person }) : t('shop.friends.helloGuest')
}

function About({ vegetable, withPrice }: { vegetable: PublicVegetable; withPrice: boolean }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const isFavourite = useFavouritesStore((s) => s.ids.includes(String(vegetable.id)))
  const options = sortPublicOptions(vegetable.options)
  const pack = options.find((o) => o.defaultOption) ?? options[0]
  return (
    <>
      {isFavourite && (
        <Heart className="text-destructive me-1 inline size-3.5 fill-current align-[-0.15em]" />
      )}
      {name(vegetable)}
      {withPrice && pack?.price != null && (
        <span className="text-primary in-[.on-green]:text-background ms-1.5 inline-block font-extrabold">
          <MoneyDisplay trimZeroPaise value={pack.price} />
          <span className="font-medium opacity-80"> / {translatePackLabel(pack.label, t)}</span>
        </span>
      )}
    </>
  )
}

/** While a mouse is on the card around them, `--mouse-x` and `--mouse-y` say where it is, from -1 to 1. */
function useEyesOnMouse(row: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = row.current
    const card = el?.closest<HTMLElement>('[data-eyes-follow]')
    if (!el || !card) return
    const part = (far: number) => String(Math.max(-1, Math.min(1, far / 160)))
    const look = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      const box = el.getBoundingClientRect()
      el.style.setProperty('--mouse-x', part(e.clientX - box.x - box.width / 2))
      el.style.setProperty('--mouse-y', part(e.clientY - box.y - box.height * 0.6))
    }
    const away = () => {
      el.style.removeProperty('--mouse-x')
      el.style.removeProperty('--mouse-y')
    }
    card.addEventListener('pointermove', look)
    card.addEventListener('pointerleave', away)
    return () => {
      card.removeEventListener('pointermove', look)
      card.removeEventListener('pointerleave', away)
    }
  }, [row])
}
