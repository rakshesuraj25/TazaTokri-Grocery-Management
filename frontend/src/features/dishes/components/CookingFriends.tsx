import { useEffect, useRef, useState } from 'react'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { usePassingPhotos } from '@/features/catalog/usePassingPhotos'
import { FRIENDS } from '@/features/catalog/friends'
import { cn } from '@/lib/utils'

/** After this long the next one jumps. */
const NEXT_MS = 2900
const JUMP_MS = 2300

/**
 * The vegetables of a dish have come alive. They stand in front of it, and one after the other takes a run and jumps
 * in; a moment later it climbs up again at its place. Only for the eye.
 */
export function CookingFriends({
  slugs,
  labels,
  className,
}: {
  /** Who stands there, by the name of the photo. Anybody we have no figure of stays away. */
  slugs: string[]
  /** What stands on the sign at their feet, for example how much of it the dish takes. */
  labels?: Readonly<Record<string, string>>
  className?: string
}) {
  const own = slugs.filter((slug) => FRIENDS[slug])
  const row = useRef<HTMLSpanElement>(null)
  const [turn, setTurn] = useState(0)
  usePassingPhotos(row, own.length > 0 ? () => setTurn((now) => now + 1) : null, NEXT_MS)

  /** Nobody jumps before the first turn. */
  const jumper = turn > 0 ? (turn - 1) % Math.max(own.length, 1) : -1
  const next = turn % Math.max(own.length, 1)
  const places = Math.max(own.length, 2)

  useEffect(() => {
    if (turn === 0) return
    const figure = row.current?.querySelector<HTMLElement>(`[data-place="${jumper}"]`)
    if (figure && row.current) jumpIn(figure, row.current)
    // Only a new turn makes somebody jump, not a vegetable that comes or goes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn])

  return (
    <span ref={row} aria-hidden data-testid="cooking-friends" className={cn('block', className)}>
      {own.map((slug, i) => (
        <span
          key={slug}
          className="absolute bottom-0 h-full transition-[left,width] duration-300"
          style={{
            width: `${100 / places}%`,
            // A single one stands in the middle.
            left: `${(100 / places) * (i + (places - own.length) / 2)}%`,
          }}
        >
          <span data-place={i} className="[container-type:size] absolute inset-0">
            <span className="animate-friend-enter absolute bottom-0 left-1/2 block w-[min(132cqw,95cqh)] -translate-x-1/2">
              <VegetableFriend
                slug={slug}
                gesture={i === jumper ? 'cheer' : i === next ? 'wave' : 'rest'}
                className="w-full"
              />
            </span>
          </span>
          {labels?.[slug] && (
            <span className="bg-card text-foreground border-border absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full border px-1.5 text-[11px] leading-5 font-bold whitespace-nowrap shadow-sm">
              {labels[slug]}
            </span>
          )}
        </span>
      ))}
    </span>
  )
}

/** A run-up, an arc into the middle of the dish, gone; then up again from below, at its own place. */
function jumpIn(figure: HTMLElement, row: HTMLElement) {
  if (typeof figure.animate !== 'function') return
  const dish = (row.closest('[data-dish]') ?? row.parentElement ?? row).getBoundingClientRect()
  const from = figure.getBoundingClientRect()
  const x = dish.x + dish.width / 2 - (from.x + from.width / 2)
  const y = dish.y + dish.height * 0.42 - (from.y + from.height * 0.62)
  figure.animate(
    [
      { transform: 'none', easing: 'ease-in-out' },
      {
        transform: 'translateY(4%) scale(1.1, 0.84)',
        offset: 0.1,
        easing: 'cubic-bezier(0.2, 0.7, 0.4, 1)',
      },
      {
        transform: `translate(${x * 0.6}px, ${y * 1.35}px) scale(0.8) rotate(${x < 0 ? -170 : 170}deg)`,
        offset: 0.3,
        easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)',
      },
      {
        transform: `translate(${x}px, ${y}px) scale(0.28) rotate(${x < 0 ? -330 : 330}deg)`,
        opacity: 1,
        offset: 0.44,
      },
      {
        transform: `translate(${x}px, ${y}px) scale(0.1) rotate(${x < 0 ? -360 : 360}deg)`,
        opacity: 0,
        offset: 0.47,
      },
      { transform: 'translateY(60%) scale(0.8)', opacity: 0, offset: 0.48 },
      { transform: 'translateY(60%) scale(0.8)', opacity: 0, offset: 0.68, easing: 'ease-out' },
      {
        transform: 'translateY(-7%) scale(0.97, 1.05)',
        opacity: 1,
        offset: 0.85,
        easing: 'ease-in-out',
      },
      { transform: 'scale(1.06, 0.93)', offset: 0.93, easing: 'ease-in-out' },
      { transform: 'none' },
    ],
    { duration: JUMP_MS },
  )
}
