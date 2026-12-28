import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { FRIENDS, type FriendShape } from '../friends'

/** `lift` holds a barbell up and `lower` lets it down again; `stir` has a spoon for the pot at its side. */
export type Gesture = 'rest' | 'wave' | 'namaste' | 'cheer' | 'lift' | 'lower' | 'stir'

/** Each vegetable stands on the ground, in the middle of a drawing this big. */
const WIDTH = 320
const HEIGHT = 338
const GROUND = 330
const LEG = 30

const INK = '#33251b'
/** Arms and legs: a dark line with a white edge, like the white edge of the photo. */
const EDGE = { stroke: '#fff', strokeWidth: 16, strokeLinecap: 'round', fill: 'none' } as const
const LIMB = { stroke: INK, strokeWidth: 7, strokeLinecap: 'round', fill: 'none' } as const
const GLOVE = { fill: '#fff', stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' } as const

/** Degrees at the shoulder and at the elbow: 0 points away from the body, 90 points down. */
type Bend = readonly [shoulder: number, elbow: number]
const HANGING: Bend = [52, 22]
/** Beside a thin vegetable a hand goes out first and then up; a wide one lifts it straight, to stay in the picture. */
const RAISED = { thin: [-12, -58], wide: [-42, -38] } as const
const UP = { thin: [-22, -44], wide: [-60, -10] } as const
/** With the barbell at the shoulders. */
const AT_SHOULDER: Bend = [14, -96]
/** Over the pot that stands beside it, so that the spoon hangs into it. */
const OVER_POT: Bend = [-34, 4]

const LOWER_ARM = { wave: 'animate-friend-wave', stir: 'animate-friend-stir' } as const

const BODY: Record<Gesture, string> = {
  rest: 'animate-friend-sway',
  wave: 'animate-friend-sway',
  namaste: 'animate-friend-bow',
  cheer: 'animate-friend-hop',
  lift: '',
  lower: '',
  stir: 'animate-friend-sway',
}

/** How the arm bends to bring the hand `x` towards the middle of the body and `y` down. */
function reach(x: number, y: number, part: number): Bend {
  const far = Math.min(Math.hypot(x, y), part * 2 - 0.5)
  const lift = Math.acos(far / (2 * part))
  const degrees = (angle: number) => (angle * 180) / Math.PI
  return [180 - degrees(Math.atan2(y, x) + lift), degrees(2 * lift)]
}

/** Turns and grows around this point of the drawing. */
const around = (x: number, y: number): CSSProperties => ({
  transformOrigin: `${(x / WIDTH) * 100}% ${(y / HEIGHT) * 100}%`,
})

/**
 * Everything that moves lies in a layer of its own, like a paper puppet. The graphics chip moves whole layers without
 * drawing them again, so a simple phone keeps its power for the shop.
 */
function Layer({
  className,
  style,
  children,
}: {
  className?: string
  style?: CSSProperties
  children: ReactNode
}) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn('absolute inset-0 size-full overflow-visible', className)}
      style={style}
    >
      {children}
    </svg>
  )
}

/**
 * A face without its vegetable looks odd, so nothing is drawn before the picture is here. Not even hidden: browsers do
 * not hand a movement to the graphics chip when it starts on something that nobody can see.
 */
function useArrived(url: string): boolean {
  const [arrived, setArrived] = useState('')
  useEffect(() => {
    const picture = new Image()
    picture.onload = () => setArrived(url)
    picture.src = url
    return () => {
      picture.onload = null
    }
  }, [url])
  return arrived === url
}

/** A vegetable that nobody cut out yet stands there as a round photo. */
const ROUND: FriendShape = {
  size: [196, 196],
  face: [98, 100, 1],
  arms: [0, 196, 112],
  feet: [
    [74, 190],
    [122, 190],
  ],
}

/** A vegetable of ours that has come alive: its photo with a drawn face, arms and legs. Only for the eye. */
export function VegetableFriend({
  slug,
  photo,
  gesture = 'rest',
  isChef = false,
  className,
}: {
  /** The name of its photo. */
  slug: string
  /** Its ordinary photo, for when it is not among the friends. */
  photo?: string
  gesture?: Gesture
  /** Wears a cook's hat. */
  isChef?: boolean
  /** Gives the width or the height; the drawing keeps its shape. */
  className?: string
}) {
  const isCutOut = slug in FRIENDS || !photo
  const url = isCutOut ? `/friends/${slug}.webp` : photo
  const arrived = useArrived(url)
  const shape = isCutOut ? FRIENDS[slug] : ROUND
  if (!shape || !arrived) return null
  return (
    <span
      aria-hidden
      data-friend={slug}
      data-gesture={gesture}
      className={cn('relative block aspect-[320/338]', className)}
    >
      <Puppet url={url} shape={shape} gesture={gesture} isChef={isChef} />
    </span>
  )
}

/** How far down from the shoulder the hand is, in lengths of half an arm. */
const handBelow = ([shoulder, elbow]: Bend) =>
  Math.sin((shoulder * Math.PI) / 180) + Math.sin(((shoulder + elbow) * Math.PI) / 180)

function Puppet({
  url,
  shape,
  gesture,
  isChef,
}: {
  url: string
  shape: FriendShape
  gesture: Gesture
  isChef: boolean
}) {
  const [width, height] = shape.size
  const left = (WIDTH - width) / 2
  const top = GROUND - LEG - height
  const [faceX, faceY, faceSize] = [left + shape.face[0], top + shape.face[1], shape.face[2]]
  const shoulder = top + shape.arms[2]
  const inside = 4 + (shape.arms[1] - shape.arms[0]) * 0.06
  const sides = [left + shape.arms[0] + inside, left + shape.arms[1] - inside] as const
  const part = Math.max(34, (sides[1] - sides[0]) * 0.27)
  /** Where folded hands meet: in front, just below the mouth. */
  const together = faceY + 46 * faceSize + 26
  const folded = gesture === 'namaste'
  const build = width > 150 ? 'wide' : 'thin'
  const fold = (side: number) => reach(Math.abs(faceX - side) - 9, together + 14 - shoulder, part)
  const bends: Record<Gesture, readonly [Bend, Bend]> = {
    rest: [HANGING, HANGING],
    wave: [HANGING, RAISED[build]],
    cheer: [UP[build], UP[build]],
    namaste: [fold(sides[0]), fold(sides[1])],
    lift: [UP[build], UP[build]],
    lower: [AT_SHOULDER, AT_SHOULDER],
    stir: [HANGING, OVER_POT],
  }
  const hasBarbell = gesture === 'lift' || gesture === 'lower'

  return (
    <>
      <Layer>
        <ellipse cx={WIDTH / 2} cy={GROUND} rx={width * 0.42} ry="7" fill="#000" opacity="0.22" />
      </Layer>
      <span className={cn('absolute inset-0', BODY[gesture])} style={around(WIDTH / 2, GROUND)}>
        <Layer>
          {shape.feet.map(([x, y], i) => (
            <g key={x} transform={`translate(${left + x} 0)`}>
              <path d={`M0 ${top + y - 8}V${GROUND - 8}`} {...EDGE} />
              <path d={`M0 ${top + y - 8}V${GROUND - 8}`} {...LIMB} />
              <path
                d={`M-8 ${GROUND}C-9 ${GROUND - 15} 12 ${GROUND - 16} 19 ${GROUND - 5}C22 ${GROUND + 1} 18 ${GROUND + 1} 14 ${GROUND + 1}H-5Z`}
                transform={i === 0 ? 'scale(-1 1)' : undefined}
                fill={INK}
                stroke="#fff"
                strokeWidth="3"
              />
            </g>
          ))}
          {shape === ROUND ? (
            <>
              <circle cx={WIDTH / 2} cy={top + height / 2} r={width / 2} fill="#fff" />
              <image
                href={url}
                x={left}
                y={top}
                width={width}
                height={height}
                preserveAspectRatio="xMidYMid slice"
                className="[clip-path:circle(46%)] [transform-box:fill-box]"
              />
            </>
          ) : (
            <image href={url} x={left} y={top} width={width} height={height} />
          )}
          {/* A thin vegetable has no room for cheeks. */}
          {faceSize === 1 &&
            [-37, 37].map((cheek) => (
              <circle
                key={cheek}
                cx={faceX + cheek}
                cy={faceY + 20}
                r="8"
                fill="#ff8a80"
                opacity="0.6"
              />
            ))}
        </Layer>
        <Eyes x={faceX} y={faceY} size={faceSize} />
        <Mouth x={faceX} y={faceY} size={faceSize} speaks={gesture !== 'rest'} />
        {isChef && (
          <Layer>
            <g transform={`translate(${faceX} ${top + 16}) scale(${Math.min(1.25, width / 130)})`}>
              <path
                d="M-31 -14C-54 -20 -52 -54 -27 -52C-22 -74 22 -74 27 -52C52 -54 54 -20 31 -14V7Q0 15 -31 7Z"
                {...GLOVE}
              />
              <path d="M-31 -10Q0 -2 31 -10" stroke={INK} strokeWidth="3" fill="none" />
              <path
                d="M-13 -20V-34M13 -20V-34"
                stroke="#cfc6bd"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </g>
          </Layer>
        )}
        {sides.map((side, i) => (
          <Arm
            key={i}
            towards={i === 0 ? -1 : 1}
            x={side}
            y={shoulder}
            part={part}
            bend={bends[gesture][i]}
            moves={
              i === 0
                ? undefined
                : gesture === 'wave'
                  ? 'wave'
                  : gesture === 'stir'
                    ? 'stir'
                    : undefined
            }
            hand={!folded}
          />
        ))}
        {hasBarbell && (
          <Layer
            className="transition-transform duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)]"
            style={{
              transform: `translateY(${((shoulder + part * handBelow(bends[gesture][0]) - 12) / HEIGHT) * 100}%)`,
            }}
          >
            <Barbell from={sides[0] - part - 26} to={sides[1] + part + 26} />
          </Layer>
        )}
        <Layer
          className={cn('transition-opacity duration-200', folded ? 'delay-200' : 'opacity-0')}
        >
          <g transform={`translate(${faceX} ${together})`}>
            <path d="M0 -30C9 -24 15 -7 14 16H-14C-15 -7 -9 -24 0 -30Z" {...GLOVE} />
            <path d="M0 -23V15" stroke={INK} strokeWidth="3" />
            <path d="M-15 15H15V25H-15Z" fill="#2f7d46" stroke={INK} strokeWidth="3" />
          </g>
        </Layer>
      </span>
    </>
  )
}

/** The bar lies on the upper edge of the drawing; whoever uses it moves it down to the hands. */
function Barbell({ from, to }: { from: number; to: number }) {
  return (
    <>
      <path d={`M${from - 8} 0H${to + 8}`} stroke="#fff" strokeWidth="13" strokeLinecap="round" />
      <path d={`M${from - 8} 0H${to + 8}`} stroke={INK} strokeWidth="6" strokeLinecap="round" />
      {[from, to].map((end) => (
        <g key={end} stroke={INK} strokeWidth="4">
          <rect x={end - 9} y="-34" width="18" height="68" rx="8" fill="#f2b632" />
          <rect
            x={end - (end === from ? 22 : -10)}
            y="-23"
            width="12"
            height="46"
            rx="6"
            fill="#e2572b"
          />
        </g>
      ))}
    </>
  )
}

function Eyes({ x, y, size }: { x: number; y: number; size: number }) {
  return (
    <Layer
      className="animate-friend-blink"
      // Not everybody blinks at the same moment.
      style={{ ...around(x, y), animationDelay: `-${(y % 42) / 10}s` }}
    >
      <g transform={`translate(${x} ${y}) scale(${size})`}>
        {[-19, 19].map((eye) => (
          <g key={eye} transform={`translate(${eye} 0)`}>
            <ellipse rx="14" ry="17" fill="#fff" stroke={INK} strokeWidth="3.5" />
            <g className="translate-x-[calc(var(--look-x,0)*5px)] translate-y-[calc(var(--look-y,0)*6px)] transition-transform duration-200">
              <circle cy="1" r="8" fill={INK} />
              <circle cx="-2.5" cy="-2.5" r="2.8" fill="#fff" />
            </g>
          </g>
        ))}
      </g>
    </Layer>
  )
}

function Mouth({ x, y, size, speaks }: { x: number; y: number; size: number; speaks: boolean }) {
  return (
    <Layer className={cn(speaks && 'animate-friend-speak')} style={around(x, y + 24 * size)}>
      <g transform={`translate(${x} ${y}) scale(${size})`}>
        <path
          d="M-16 24Q0 30 16 24Q14 46 0 46Q-14 46 -16 24Z"
          fill="#6b1717"
          stroke="#fff"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M-8 40Q0 33 8 40Q5 44 0 44Q-5 44 -8 40Z" fill="#f2837e" />
      </g>
    </Layer>
  )
}

function Arm({
  towards,
  x,
  y,
  part,
  bend,
  moves,
  hand,
}: {
  /** The side it hangs on: -1 is left, 1 is right. */
  towards: 1 | -1
  x: number
  y: number
  /** From the shoulder to the elbow, and again to the hand. */
  part: number
  bend: Bend
  /** What the lower arm does all the time. */
  moves?: 'wave' | 'stir'
  hand: boolean
}) {
  const joint = (px: number, degrees: number) => ({
    className:
      'absolute inset-0 transition-transform duration-500 ease-[cubic-bezier(0.3,1.4,0.5,1)]',
    style: { ...around(px, y), transform: `rotate(${degrees * towards}deg)` },
  })
  const elbow = x + part * towards
  const wrist = elbow + part * towards
  return (
    <span {...joint(x, bend[0])}>
      <Layer>
        <path d={`M${x} ${y}H${elbow}`} {...EDGE} />
        <path d={`M${x} ${y}H${elbow}`} {...LIMB} />
      </Layer>
      <span {...joint(elbow, bend[1])}>
        <Layer className={moves && LOWER_ARM[moves]} style={around(elbow, y)}>
          {moves === 'stir' && (
            // The spoon hangs straight down into the pot, whatever the arm does.
            <g
              transform={`translate(${wrist + 12 * towards} ${y}) rotate(${-(bend[0] + bend[1]) * towards})`}
            >
              <path d="M0 -40V66" stroke="#fff" strokeWidth="14" strokeLinecap="round" />
              <path d="M0 -40V66" stroke="#a9713b" strokeWidth="8" strokeLinecap="round" />
              <ellipse cy="74" rx="13" ry="17" fill="#a9713b" />
            </g>
          )}
          <path d={`M${elbow + 9 * towards} ${y}H${wrist}`} {...EDGE} />
          <path d={`M${elbow} ${y}H${wrist}`} {...LIMB} />
          <path
            d="M-3 -9C2 -13 8 -13 12 -11C10 -17 11 -24 16 -24C21 -24 21 -16 21 -11C28 -14 37 -12 37 -8C37 -5 33 -4 29 -4C35 -3 40 -1 39 3C38 6 33 6 29 5C33 7 36 10 34 13C31 16 25 14 21 12C12 14 2 13 -3 9Z"
            transform={`translate(${wrist} ${y}) scale(${towards} 1)`}
            className={cn('transition-opacity duration-200', !hand && 'opacity-0')}
            {...GLOVE}
          />
        </Layer>
      </span>
    </span>
  )
}
