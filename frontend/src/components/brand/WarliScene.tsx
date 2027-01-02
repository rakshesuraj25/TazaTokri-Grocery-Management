import { cn } from '@/lib/utils'

export const GROUND = 102

/** One person in the way of the Warli painters: two triangles, a round head and thin arms and legs. */
export function Person({
  x,
  size = 1,
  carries = false,
  holds,
  faces = 1,
}: {
  x: number
  size?: number
  /** A full tokri on the head. */
  carries?: boolean
  /** A hoe for the field, or both arms up. */
  holds?: 'hoe' | 'joy'
  faces?: 1 | -1
}) {
  return (
    <g
      transform={`translate(${x} ${GROUND}) scale(${size * faces} ${size})`}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx={0} cy={-46} r={4.2} />
      <path stroke="none" d="M-9 -38H9L0 -23zM-7 -9H7L0 -23z" />
      <path fill="none" d="M-4 -9 -9 0h-4M4 -9 8 0h-4" />
      {carries ? (
        <>
          <path fill="none" d="M-9 -38-14 -49-9 -56M9 -38 14 -49 9 -56" />
          <path stroke="none" d="M-14 -61H14L9 -52H-9z" />
          <circle cx={-7} cy={-64} r={3} stroke="none" />
          <circle cx={0} cy={-66} r={3.6} stroke="none" />
          <circle cx={7} cy={-64} r={3} stroke="none" />
        </>
      ) : holds === 'hoe' ? (
        <path fill="none" d="M-9 -38 6 -30M9 -38 16 -30M4 -40 27 -8l-7 3" />
      ) : holds === 'joy' ? (
        <path fill="none" d="M-9 -38-17 -47l-3 -7M9 -38 17 -47l3 -7" />
      ) : (
        <path fill="none" d="M-9 -38-16 -29l5 6M9 -38 16 -29l-5 6" />
      )}
    </g>
  )
}

/** A bullock before the cart. */
export function Bullock({ x }: { x: number }) {
  return (
    <g
      transform={`translate(${x} ${GROUND})`}
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
    >
      <path stroke="none" d="M-19 -32 0 -24 19 -33V-15L0 -21-19 -14z" />
      <path
        fill="none"
        d="M-16 -16-18 0M-10 -18-9 0M10 -18 9 0M16 -16 18 0M-19 -31c-6 3-5 9-7 14"
      />
      <path stroke="none" d="M18 -38l13 5-4 6-9 -2z" />
      <path fill="none" d="M21 -37c-3-6 0-10 4-12M25 -36c0-5 3-8 7-9" />
    </g>
  )
}

const CROPS = [14, 28, 42, 56, 70]

/**
 * From the sheti to the ghar, as the Warli people of Maharashtra paint their days: a field, a bullock cart, people with
 * a tokri on the head, and a house where somebody waits. White lines on the colour below it. Only for the eye.
 */
export function WarliScene({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 640 108"
      aria-hidden
      data-testid="warli-scene"
      className={cn('block w-full overflow-visible', className)}
    >
      <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        {/* The sun, a spiral with rays. */}
        <path d="M40 26c0-4 6-4 6 1 0 7-12 7-12-1 0-11 18-11 18 1 0 14-24 14-24-1" />
        <path d="M40 4v5M58 11l-4 4M64 28h-5M22 11l4 4M16 28h5M40 45v4M56 42l-3-3M24 42l3-3" />
        {CROPS.map((x) => (
          <path key={x} d={`M${x} ${GROUND}V${GROUND - 15}m0 8l-6-6m6 6l6-6m-6 0l-4-6m4 6l4-6`} />
        ))}
        {/* The cart. */}
        <circle cx={166} cy={88} r={13} />
        <path d="M166 75v26M153 88h26M157 79l18 18M175 79l-18 18" />
        <path d="M144 72h48l20 1M148 72l-4-16M188 72l4-16" />
        {/* A tree with birds. */}
        <path d="M288 102V52M288 74l-16-14M288 66l15-16M288 84l18-14M288 80l-19-4M288 56l-9-13M288 52l8-14" />
        <path d="M330 22l5 4 5-4M350 32l4 3 4-3M316 36l4 3 4-3" />
        {/* The house. */}
        <path d="M500 102V62h60v40M490 64l40-32 40 32zM521 102V78h18v24M503 72h10M547 72h10M503 82h10M547 82h10" />
        <path d="M506 62l24-20 24 20M518 62l12-10 12 10" />
        <path d="M2 102.500h636" />
      </g>
      <g fill="currentColor">
        {[
          [270, 57],
          [303, 47],
          [308, 67],
          [266, 75],
          [277, 41],
          [297, 36],
          [288, 46],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r={4} />
        ))}
        <path d="M146 57c6-9 38-9 44 0v13h-44z" />
      </g>
      <Person x={94} holds="hoe" />
      <Bullock x={228} />
      <g className="animate-walk-on">
        <Person x={352} carries />
        <Person x={392} carries />
        <Person x={430} size={0.78} carries />
      </g>
      <Person x={590} holds="joy" faces={-1} />
      <Person x={618} size={0.64} holds="joy" />
    </svg>
  )
}
