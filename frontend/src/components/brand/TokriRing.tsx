import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

/** A round cane tokri seen from above, with a photo in it. Give it a width. */
export function TokriRing({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={cn('tokri-ring relative block aspect-square shrink-0', className)}>
      <span className="block size-full overflow-hidden rounded-full shadow-[inset_0_0_0_1px_rgb(0_0_0/0.15)]">
        {children}
      </span>
      {/* The rim throws a little shade into the tokri. */}
      <span className="pointer-events-none absolute inset-[8.6%] rounded-full shadow-[inset_0_3px_7px_rgb(40_20_5/0.45)]" />
    </span>
  )
}
