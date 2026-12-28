import { cn } from '@/lib/utils'

/** Where each wisp rises, how wide it is, and when it starts, so that the three never move together. */
const WISPS = [
  { left: '18%', width: '34%', delay: '0s' },
  { left: '46%', width: '42%', delay: '-1.7s' },
  { left: '70%', width: '30%', delay: '-3.1s' },
] as const

/** Steam that rises from a hot dish. Only for the eye. */
export function Steam({ className }: { className?: string }) {
  return (
    <span aria-hidden data-testid="steam" className={cn('pointer-events-none block', className)}>
      {WISPS.map(({ left, width, delay }) => (
        <img
          key={left}
          src="/steam.svg"
          alt=""
          className="animate-steam absolute bottom-0 opacity-0"
          style={{ left, width, animationDelay: delay }}
        />
      ))}
    </span>
  )
}
