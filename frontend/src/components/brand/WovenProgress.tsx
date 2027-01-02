import { cn } from '@/lib/utils'

const STRANDS = 16

/** How far something is, as a strip of cane that is woven further strand by strand. */
export function WovenProgress({
  value,
  label,
  className,
}: {
  /** 0 to 100. */
  value: number
  label: string
  className?: string
}) {
  const percent = Math.max(0, Math.min(100, value))
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className={cn('flex h-3 gap-0.5', className)}
    >
      {Array.from({ length: STRANDS }, (_, i) => (
        <span
          key={i}
          className={cn(
            'flex-1 rounded-sm transition-colors duration-500',
            (i + 0.5) * (100 / STRANDS) > percent
              ? 'bg-foreground/12'
              : i % 2
                ? 'bg-cane-dark'
                : 'bg-cane',
          )}
        />
      ))}
    </div>
  )
}
