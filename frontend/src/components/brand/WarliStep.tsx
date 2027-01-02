import { cn } from '@/lib/utils'
import { Bullock, GROUND, Person } from './WarliScene'

export type WarliStepKind = 'sheti' | 'market' | 'shop' | 'ghar'

/** One picture of the way from the sheti to the ghar. Only for the eye. */
export function WarliStep({ kind, className }: { kind: WarliStepKind; className?: string }) {
  return (
    <svg viewBox="0 26 128 78" aria-hidden className={cn('block overflow-visible', className)}>
      <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
        <path d={`M2 ${GROUND + 0.5}h124`} />
        {kind === 'sheti' &&
          [12, 28, 44, 108, 122].map((x) => (
            <path key={x} d={`M${x} ${GROUND}v-20m0 11l-7-7m7 7l7-7m-7 0l-5-7m5 5l5-7`} />
          ))}
        {kind === 'market' && (
          <>
            <circle cx={26} cy={88} r={13} />
            <path d="M26 75v26M13 88h26M17 79l18 18M35 79L17 97M4 72h48l16 1M8 72L4 56M48 72l4-16" />
          </>
        )}
        {kind === 'shop' && (
          <path d="M84 102V50M62 54l44-6M62 54l-9 22h18zM106 48l-9 22h18zM74 102h20M14 102V74h22v28" />
        )}
        {kind === 'ghar' && (
          <path d="M64 102V62h54v40M54 64l37-30 37 30zM82 102V78h18v24M68 72h8M106 72h8" />
        )}
      </g>
      {kind === 'sheti' && <Person x={74} holds="hoe" />}
      {kind === 'market' && (
        <>
          <path fill="currentColor" d="M6 57c6-9 38-9 44 0v13H6z" />
          <Bullock x={92} />
        </>
      )}
      {kind === 'shop' && (
        <g fill="currentColor">
          <path d="M53 76h18c0 8-18 8-18 0zM97 70h18c0 8-18 8-18 0zM12 66h26l-3 10H15z" />
          <circle cx={18} cy={62} r={4} />
          <circle cx={26} cy={60} r={4.5} />
          <circle cx={33} cy={62} r={4} />
        </g>
      )}
      {kind === 'ghar' && (
        <>
          <Person x={18} carries />
          <Person x={46} size={0.72} holds="joy" faces={-1} />
        </>
      )}
    </svg>
  )
}
