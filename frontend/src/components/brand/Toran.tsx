import { cn } from '@/lib/utils'

/** Marigolds and mango leaves over the door, as at home on a festival. Only for the eye. */
export function Toran({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      data-testid="toran"
      className={cn('pointer-events-none block h-9 w-full', className)}
    >
      <defs>
        <pattern id="toran" width="72" height="36" patternUnits="userSpaceOnUse">
          <path d="M0 3h72" className="stroke-tag" strokeWidth={2} />
          {[9, 45].map((x) => (
            <g key={x}>
              <path d={`M${x} 3c-7 8-6 20 0 28 6-8 7-20 0-28z`} className="fill-leaf" />
              <path d={`M${x} 6v22`} className="stroke-peacock-deep" strokeWidth={1} />
            </g>
          ))}
          {[27, 63].map((x, i) => (
            <g key={x} className={i ? 'fill-tag' : 'fill-marigold'}>
              <circle cx={x} cy={8} r={6.5} />
              <circle cx={x} cy={19} r={5} />
              <circle cx={x} cy={27.5} r={3.5} />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="36" fill="url(#toran)" />
    </svg>
  )
}
