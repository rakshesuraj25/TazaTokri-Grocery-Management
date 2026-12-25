import type { CSSProperties } from 'react'
import { useFlights } from '../flights'

/** Draws the photos that are flying to the cart, above everything else. */
export function FlyToCart() {
  const flights = useFlights((s) => s.flights)
  const land = useFlights((s) => s.land)
  return flights.map(({ id, src, left, top, size, dx, dy }) => (
    <img
      key={id}
      src={src}
      alt=""
      aria-hidden
      onAnimationEnd={() => land(id)}
      className="animate-fly pointer-events-none fixed z-60 rounded-full object-cover shadow-[var(--shadow-floating)]"
      style={
        {
          left,
          top,
          width: size,
          height: size,
          '--dx': `${dx}px`,
          '--dy': `${dy}px`,
        } as CSSProperties
      }
    />
  ))
}
