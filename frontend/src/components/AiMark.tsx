import { cn } from '@/lib/utils'

const TILE_SIZE = {
  sm: 'size-6 rounded-md',
  md: 'size-8 rounded-lg',
  lg: 'size-10 rounded-xl',
} as const

/** The spark on its own, in the colour of the text around it. Alive, its small star twinkles. */
export function AiSpark({ className, isAlive = false }: { className?: string; isAlive?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={cn('size-5 shrink-0', className)}
      aria-hidden
    >
      <path d="M10 5c1 5 3 7 8 8-5 1-7 3-8 8-1-5-3-7-8-8 5-1 7-3 8-8Z" />
      <path
        d="M18.5 2c.5 2.4 1.6 3.5 4 4-2.4.5-3.5 1.6-4 4-.5-2.4-1.6-3.5-4-4 2.4-.5 3.5-1.6 4-4Z"
        className={cn(isAlive && 'animate-twinkle origin-center [transform-box:fill-box]')}
      />
    </svg>
  )
}

/**
 * The one sign for AI in the app: a white spark on a green tile. Use it only where Google's AI reads or
 * writes something, so staff always know which words come from a computer guess and need a check.
 */
export function AiMark({
  size = 'md',
  isAlive,
  className,
}: {
  size?: keyof typeof TILE_SIZE
  isAlive?: boolean
  className?: string
}) {
  return (
    <span
      data-testid="ai-mark"
      aria-hidden
      className={cn(
        'from-primary to-deep-green inline-flex shrink-0 items-center justify-center bg-linear-to-br text-white',
        TILE_SIZE[size],
        className,
      )}
    >
      <AiSpark
        isAlive={isAlive}
        className={size === 'sm' ? 'size-4' : size === 'md' ? 'size-5' : 'size-6'}
      />
    </span>
  )
}
