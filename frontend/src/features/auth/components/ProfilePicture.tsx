import { useState } from 'react'
import { cn } from '@/lib/utils'

/** The vegetable a person chose as their picture, or the first letter of their name. */
export function ProfilePicture({
  name,
  picture,
  className,
}: {
  name: string
  picture?: string | null
  className?: string
}) {
  const [failed, setFailed] = useState<string | null>(null)

  if (picture && picture !== failed) {
    return (
      <img
        src={`/vegetables/small/${picture}.jpg`}
        alt=""
        data-testid="profile-picture"
        onError={() => setFailed(picture)}
        className={cn('bg-secondary size-8 shrink-0 rounded-full object-cover', className)}
      />
    )
  }
  return (
    <span
      aria-hidden
      data-testid="profile-picture"
      className={cn(
        'bg-primary text-primary-foreground font-display flex size-8 shrink-0 items-center justify-center rounded-full text-sm leading-none font-bold',
        className,
      )}
    >
      {[...name.trim()][0]?.toUpperCase()}
    </span>
  )
}
