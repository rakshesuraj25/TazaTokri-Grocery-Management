import type { ReactNode } from 'react'
import { useDayPart } from '@/hooks/useDayPart'
import { cn } from '@/lib/utils'

/**
 * "Your order is on its way": our scooter on the road. The road and the houses pass by while the scooter rides on, so
 * it never jumps back to a start. It is a picture, not a map: it says nothing about where the rider is.
 */
export function DeliveryRide() {
  const part = useDayPart()
  const dark = part === 'night' || part === 'evening'
  return (
    <div
      aria-hidden
      data-testid="order-on-the-way"
      className={cn(
        'relative h-24 overflow-hidden rounded-xl',
        dark
          ? 'bg-linear-to-b from-[#1d2b4a] to-[#54607f]'
          : 'bg-linear-to-b from-[#cfe8f5] to-[#f6f3e4]',
      )}
    >
      <span
        className={cn(
          'absolute top-3 right-6 size-6 rounded-full',
          dark
            ? 'bg-[#f4efd2] shadow-[0_0_14px_2px_rgb(244_239_210/0.5)]'
            : 'bg-[#ffd66b] shadow-[0_0_18px_4px_rgb(255_214_107/0.6)]',
        )}
      />
      <Strip seconds={46} className={cn('bottom-6 h-12', dark ? 'opacity-45' : 'opacity-70')}>
        <Hills />
      </Strip>
      <Strip seconds={15} className="bottom-5 h-14">
        <Street lit={dark} />
      </Strip>
      <span
        className={cn('absolute inset-x-0 bottom-0 h-6', dark ? 'bg-[#3a3f4c]' : 'bg-[#6b6f76]')}
      />
      <Strip seconds={5.5} className="bottom-2 h-1">
        <svg viewBox="0 0 640 4" preserveAspectRatio="none" className="h-full w-full">
          <path d="M0 2H640" stroke="#f3efe2" strokeWidth="2.5" strokeDasharray="22 18" />
        </svg>
      </Strip>
      <span className="animate-drift absolute bottom-1 left-[30%] block h-16 w-22 sm:left-[38%]">
        <span className="absolute inset-x-2 bottom-0 h-1.5 rounded-[50%] bg-black/30 blur-[1px]" />
        <Dust className="left-0" />
        <Dust className="left-1 [animation-delay:0.3s]" />
        <Dust className="left-0.5 [animation-delay:0.6s]" />
        <Scooter />
      </span>
    </div>
  )
}

/** A picture drawn twice, side by side: when the first has passed, the second stands exactly where the first began. */
function Strip({
  seconds,
  className,
  children,
}: {
  seconds: number
  className?: string
  children: ReactNode
}) {
  return (
    <span
      className={cn(
        'animate-pass absolute left-0 flex w-[80rem] [&>*]:w-[40rem] [&>*]:shrink-0',
        className,
      )}
      style={{ animationDuration: `${seconds}s` }}
    >
      {children}
      {children}
    </span>
  )
}

/** What the back wheel throws up. */
export function Dust({ className }: { className?: string }) {
  return (
    <span
      className={cn('animate-dust absolute bottom-1 size-1.5 rounded-full bg-[#cfc7b4]', className)}
    />
  )
}

function Hills() {
  return (
    <svg viewBox="0 0 640 48" preserveAspectRatio="none" className="h-full">
      <path
        d="M0 48V30C40 18 80 14 120 22C170 32 200 10 250 8C310 6 330 28 380 28C430 28 450 14 500 14C560 14 590 26 640 30V48Z"
        fill="#9cc3a0"
      />
    </svg>
  )
}

/** Small houses, a shop and trees, as in a lane in Pune. */
function Street({ lit }: { lit: boolean }) {
  const pane = lit ? '#ffd97a' : '#dcecf2'
  return (
    <svg viewBox="0 0 640 56" className="h-full">
      <Tree x={18} />
      <House x={46} wall="#e9c9a1" roof="#a8553a" pane={pane} />
      <Tree x={118} tall />
      <House x={150} wall="#dfe3d2" roof="#6d7f5d" pane={pane} wide />
      <Tree x={262} />
      <House x={290} wall="#f1d8c4" roof="#8a4b52" pane={pane} />
      <Tree x={362} tall />
      <Tree x={386} />
      <House x={418} wall="#e6d3b3" roof="#a8553a" pane={pane} wide />
      <Tree x={530} tall />
      <House x={556} wall="#d9dfe6" roof="#5f6f86" pane={pane} />
    </svg>
  )
}

function Tree({ x, tall }: { x: number; tall?: boolean }) {
  const top = tall ? 14 : 24
  return (
    <g>
      <path d={`M${x} 56V${top + 10}`} stroke="#7c5a3a" strokeWidth="3" />
      <circle cx={x} cy={top + 6} r={tall ? 12 : 9} fill="#4c9459" />
      <circle cx={x - 5} cy={top + 11} r={tall ? 8 : 6} fill="#3d8049" />
      <circle cx={x + 3} cy={top + 2} r={tall ? 6 : 4.5} fill="#69ad70" />
    </g>
  )
}

function House({
  x,
  wall,
  roof,
  pane,
  wide,
}: {
  x: number
  wall: string
  roof: string
  pane: string
  wide?: boolean
}) {
  const w = wide ? 84 : 52
  return (
    <g>
      <rect x={x} y={26} width={w} height={30} fill={wall} />
      <path d={`M${x - 5} 27L${x + w / 2} ${wide ? 11 : 9}L${x + w + 5} 27Z`} fill={roof} />
      <rect x={x + 8} y={33} width={11} height={10} rx={1} fill={pane} />
      {wide && <rect x={x + w - 19} y={33} width={11} height={10} rx={1} fill={pane} />}
      <rect x={x + w / 2 - 4} y={38} width={11} height={18} rx={1} fill="#8a5a3b" />
    </g>
  )
}

/** The rider with a crate of vegetables. The wheels turn and the rest of it shakes a little, as on a real road. */
export function Scooter() {
  return (
    <svg viewBox="0 0 88 64" className="absolute inset-0 size-full overflow-visible">
      <g className="animate-bob origin-center [transform-box:fill-box]">
        {/* crate of vegetables */}
        <circle cx="13" cy="13" r="5" fill="#db4a31" />
        <circle cx="21" cy="12" r="4.5" fill="#e9a92b" />
        <path d="M8 15C5 10 5.5 6 8.5 3C11 6 11.5 11 9.5 15Z" fill="#58b07d" />
        <path d="M24 15C23 9 25.5 5 30 3.500C31 8.5 29 13 26 15Z" fill="#2d7a4f" />
        <rect
          x="4"
          y="14"
          width="27"
          height="20"
          rx="2.5"
          fill="#e2b674"
          stroke="#7a4526"
          strokeWidth="1.6"
        />
        <path d="M4.5 20.700H30.500M4.5 27.300H30.5" stroke="#7a4526" strokeWidth="1.3" />
        {/* body of the scooter */}
        <path d="M10 48C9 39 15 35 23 35H42C45 35 46 38 45 41L43 48Z" fill="#2e6f40" />
        <path d="M41 47H58" stroke="#235832" strokeWidth="5" strokeLinecap="round" />
        <path d="M59 47L65.5 24" stroke="#2e6f40" strokeWidth="6" strokeLinecap="round" />
        <path d="M65 25L73 51" stroke="#4a4f55" strokeWidth="3" strokeLinecap="round" />
        <path d="M61 19.500L69 18" stroke="#333" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="69.5" cy="25.5" r="3.2" fill="#fff3c4" stroke="#235832" strokeWidth="1.2" />
        <path
          d="M66 41C68 37 78 37 81 44"
          stroke="#2e6f40"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="21" y="31.5" width="23" height="5" rx="2.5" fill="#3b2b22" />
        {/* rider */}
        <path
          d="M37 31L50 36L52 45.5"
          stroke="#33475b"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M50 46.500H56" stroke="#2a2a2a" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M36.5 29L42 14.5" stroke="#f0ede4" strokeWidth="11" strokeLinecap="round" />
        <path
          d="M42.5 15.500L51 22.500L62 19.5"
          stroke="#d9d4c5"
          strokeWidth="4.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <circle cx="62.5" cy="19.3" r="2.3" fill="#a86f4c" />
        <circle cx="45.5" cy="4.5" r="5.2" fill="#a86f4c" />
        <path
          d="M39 5.500C38.5 -1.5 43 -4.5 47 -4C51.5 -3.5 53 0 52.5 2.500L46 3L45 7.500C42.5 8 40 7.5 39 5.500Z"
          fill="#c8442f"
        />
      </g>
      <Wheel x={22} />
      <Wheel x={74} />
    </svg>
  )
}

function Wheel({ x }: { x: number }) {
  return (
    <g className="animate-wheel origin-center [transform-box:fill-box]">
      <circle cx={x} cy="52" r="8.5" fill="#d9dbde" stroke="#2b2b2b" strokeWidth="3.6" />
      <path d={`M${x - 6} 52H${x + 6}M${x} 46V58`} stroke="#7d838a" strokeWidth="1.3" />
      <circle cx={x} cy="52" r="1.9" fill="#4a4f55" />
    </g>
  )
}
