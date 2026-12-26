import { FRIENDS } from '@/features/catalog/friends'
import { cn } from '@/lib/utils'

/** The drawing is this big; everything in it is placed in points and shown in percent. */
const WIDTH = 320
const HEIGHT = 240
/** Behind the rim, where nobody sees that the vegetables end. */
const GROUND = 171
const FEWEST = 4
const MOST = 7
/** How big they are when there are so many. */
const SIZE = [0, 0, 0, 0, 0.62, 0.56, 0.52, 0.48]

const percent = (points: number, of: number) => `${(points / of) * 100}%`

/** The vegetables, more than once when there are only a few, so that the basket is never half empty. */
function fill(slugs: string[]): string[] {
  const own = slugs.filter((slug) => FRIENDS[slug]).slice(0, MOST)
  if (own.length === 0) return []
  return Array.from({ length: Math.max(own.length, FEWEST) }, (_, i) => own[i % own.length])
}

/**
 * Our own basket with the vegetables of a dish in it: a drawn tokri and cut-outs of our photos. The tall ones stand in
 * the middle at the back, like in a real one. Only for the eye.
 */
export function DishBasket({ slugs, className }: { slugs: string[]; className?: string }) {
  const height = (slug: string) => FRIENDS[slug]!.size[1]
  const shown = fill(slugs).sort((a, b) => height(b) - height(a))
  const size = SIZE[shown.length]
  const step = 196 / Math.max(shown.length, FEWEST)
  const seen = new Map<string, number>()

  return (
    <span
      aria-hidden
      data-testid="dish-basket"
      className={cn('relative block aspect-[4/3] overflow-hidden', className)}
    >
      {shown.map((slug, i) => {
        const [w, h] = FRIENDS[slug]!.size
        const nth = seen.get(slug) ?? 0
        seen.set(slug, nth + 1)
        // From the middle to both sides: 0, -1, 1, -2, 2 …
        const place = (Math.ceil(i / 2) * (i % 2 ? -1 : 1) + (shown.length % 2 ? 0 : 0.5)) * step
        return (
          <img
            key={`${slug}-${nth}`}
            src={`/friends/${slug}.webp`}
            alt=""
            width={w}
            height={h}
            loading="lazy"
            decoding="async"
            className="animate-fade-in absolute max-w-none origin-bottom transition-all duration-300 motion-reduce:transition-none"
            style={{
              width: percent(w * size, WIDTH),
              left: percent(WIDTH / 2 + place - (w * size) / 2, WIDTH),
              bottom: percent(HEIGHT - GROUND, HEIGHT),
              rotate: `${place * 0.16}deg`,
              zIndex: i,
            }}
          />
        )
      })}
      <img src="/basket.svg" alt="" className="absolute inset-0 z-10 size-full" />
    </span>
  )
}
