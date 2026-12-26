import { useState } from 'react'
import { cn } from '@/lib/utils'

/** Where each leaf starts, how big it is and how fast it falls: no two alike, as with real leaves. */
const LEAVES = [
  { shape: 'curry', place: 'left-[14%] size-7', wait: 0.3, fall: 6.2, sway: 1.35, turn: 3.4 },
  { shape: 'methi', place: 'left-[36%] size-8', wait: 1.7, fall: 7.6, sway: 1.7, turn: 5.2 },
  { shape: 'curry', place: 'left-[60%] size-8', wait: 0.9, fall: 6.8, sway: 1.5, turn: 4.1 },
  { shape: 'methi', place: 'left-[80%] size-7', wait: 2.6, fall: 7.1, sway: 1.25, turn: 4.6 },
] as const

/** A few leaves fall once when the shop opens, and are gone. They are only there for the eye. */
export function FallingLeaves() {
  const [inTheAir, setInTheAir] = useState<number>(LEAVES.length)
  if (inTheAir === 0) return null
  return LEAVES.map(({ shape, place, wait, fall, sway, turn }) => (
    <span
      key={place}
      aria-hidden
      className={cn(
        'animate-leaf-fall pointer-events-none absolute top-0 opacity-0 motion-reduce:hidden',
        place,
      )}
      style={{ animationDelay: `${wait}s`, animationDuration: `${fall}s` }}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) setInTheAir((n) => n - 1)
      }}
    >
      <span
        className="animate-leaf-sway block size-full perspective-near"
        style={{ animationDuration: `${sway}s` }}
      >
        <span
          className="animate-leaf-turn block size-full drop-shadow-[0_3px_2px_rgb(0_0_0/0.25)]"
          style={{ animationDuration: `${turn}s` }}
        >
          {shape === 'curry' ? <CurryLeaf /> : <MethiLeaf />}
        </span>
      </span>
    </span>
  ))
}

/** One half of a leaf catches the light and the other does not. */
function CurryLeaf() {
  return (
    <svg viewBox="0 0 24 24" className="size-full">
      <path d="M12 1C6.5 5.5 4.5 12 12 21Z" fill="#6fb255" />
      <path d="M12 1C17.5 5.5 19.5 12 12 21Z" fill="#3f8a3c" />
      <path d="M12 2V23.5" stroke="#dcedc0" strokeWidth="0.9" strokeLinecap="round" />
      <path
        d="M12 8L8.5 6.500M12 12L7.8 10.200M12 16L8.8 14.300M12 8L15.5 6.500M12 12L16.2 10.200M12 16L15.2 14.3"
        stroke="#dcedc0"
        strokeWidth="0.5"
        strokeLinecap="round"
        opacity="0.8"
      />
    </svg>
  )
}

function MethiLeaf() {
  return (
    <svg viewBox="0 0 24 24" className="size-full">
      <path d="M12 14V23.5" stroke="#7fae58" strokeWidth="1.1" strokeLinecap="round" />
      <path d="M12 14C7.5 12 7.5 4.5 12 2C16.5 4.5 16.5 12 12 14Z" fill="#5da24a" />
      <path d="M12 14C9 17.5 3 17 1.5 12.500C5 9.5 10.5 10.5 12 14Z" fill="#74b65a" />
      <path d="M12 14C15 17.5 21 17 22.5 12.500C19 9.5 13.5 10.5 12 14Z" fill="#438e3e" />
      <path
        d="M12 13.500V4.500M11 13.500L4.5 12.800M13 13.500L19.5 12.8"
        stroke="#e3f1cb"
        strokeWidth="0.6"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  )
}
