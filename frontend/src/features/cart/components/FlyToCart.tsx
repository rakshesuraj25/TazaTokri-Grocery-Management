import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'
import { useFlights } from '../flights'

/**
 * Draws the photos that are thrown into the cart, above everything else. Sideways, up and down, and turning are three
 * movements of their own, so together they make the curve of a real throw.
 */
export function FlyToCart() {
  const flights = useFlights((s) => s.flights)
  const land = useFlights((s) => s.land)
  return flights.map(({ id, src, left, top, size, dx, dy }) => (
    <span
      key={id}
      aria-hidden
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) land(id)
      }}
      className="animate-throw-x pointer-events-none fixed z-60"
      style={{ left, top, '--dx': `${dx}px`, '--dy': `${dy}px` } as CSSProperties}
    >
      <span className={cn('block', dy < 0 ? 'animate-throw-up' : 'animate-throw-down')}>
        <img
          src={src}
          alt=""
          className="animate-throw-spin block rounded-full object-cover shadow-[var(--shadow-floating)]"
          style={{ width: size, height: size }}
        />
      </span>
    </span>
  ))
}
