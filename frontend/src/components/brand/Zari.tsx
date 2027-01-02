import { cn } from '@/lib/utils'

/** The woven gold and pink edge of a Paithani: below every top bar of TazaTokri. Its teeth hang over what comes next. */
export function Zari({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      data-testid="zari"
      className={cn(
        'zari pointer-events-none absolute inset-x-0 -bottom-2.5 block print:hidden',
        className,
      )}
    />
  )
}
