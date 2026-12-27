import { useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { useOwnPhoto } from '../hooks'
import { isOwnPhoto } from '../profilePictures'

interface Person {
  name: string
  className?: string
}

/** A person's picture: their own photo, one of our vegetables, or the first letter of their name. */
export function ProfilePicture({
  picture,
  teamMemberId,
  ...person
}: Person & {
  picture?: string | null
  /** For the owner, who also sees the photos of staff and riders. Without it, it is your own picture. */
  teamMemberId?: number
}) {
  if (isOwnPhoto(picture)) {
    return <OwnPhoto picture={picture} teamMemberId={teamMemberId} {...person} />
  }
  return <Picture src={picture && `/vegetables/small/${picture}.jpg`} {...person} />
}

function OwnPhoto({
  picture,
  teamMemberId,
  ...person
}: Person & { picture: string; teamMemberId?: number }) {
  const { data, isPending } = useOwnPhoto(picture, teamMemberId)
  if (isPending)
    return <Skeleton className={cn('size-8 shrink-0 rounded-full', person.className)} />
  return <Picture src={data} {...person} />
}

function Picture({ src, name, className }: Person & { src?: string | null }) {
  const [failed, setFailed] = useState<string | null>(null)

  if (src && src !== failed) {
    return (
      <img
        src={src}
        alt=""
        data-testid="profile-picture"
        onError={() => setFailed(src)}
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
