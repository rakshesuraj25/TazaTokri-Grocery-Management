import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ChoosePicture } from '@/features/auth/components/ChoosePicture'
import { ProfileName } from '@/features/auth/components/ProfileName'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { useProfile } from '@/features/auth/hooks'
import { useAuthStore } from '@/features/auth/store'
import { GreetingFriends } from '@/features/catalog/components/GreetingFriends'
import { useFavouritesStore } from '@/features/catalog/favouritesStore'
import { friendsFor } from '@/features/catalog/friends'
import { usePublicVegetables } from '@/features/catalog/hooks'
import { vegetableSlug } from '@/features/catalog/vegetableImages'
import { fmtMonth } from '@/lib/dates'

/** Who you are in this shop: your picture, name and number, and how long you have been with us. */
export function ProfileCard({ children }: { children?: ReactNode }) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const { data: profile } = useProfile()
  const [choosing, setChoosing] = useState(false)

  const roles = user?.roles ?? []
  const name = user?.fullName || user?.phone || t(`roles.${roles[0] ?? 'CUSTOMER'}`)
  const isOwner = roles.includes('OWNER')
  // The owner gives staff and riders their names: reports and deliveries show them.
  const canRename = isOwner || roles.every((role) => role === 'CUSTOMER')

  // On the stage stand the vegetables this person likes; until there are some, everybody comes by.
  const { data: vegetables } = usePublicVegetables()
  const favouriteIds = useFavouritesStore((s) => s.ids)
  const friends = useMemo(() => {
    const all = vegetables ?? []
    const liked = all.filter((v) => favouriteIds.includes(String(v.id)))
    const chosen = all.filter((v) => vegetableSlug(v.nameEn) === user?.avatar)
    return friendsFor(liked.length > 0 ? liked : all, favouriteIds, chosen)
  }, [vegetables, favouriteIds, user?.avatar])

  return (
    <Card data-eyes-follow className="overflow-hidden">
      <div className="from-turmeric-light to-secondary border-border/60 relative h-26 border-b bg-linear-to-r print:hidden">
        <GreetingFriends vegetables={friends} places={3} className="left-28" />
      </div>
      <div className="space-y-4 p-4 pt-0">
        <div className="flex items-start gap-4">
          <button
            type="button"
            aria-label={t('account.changePicture')}
            title={t('account.changePicture')}
            onClick={() => setChoosing(true)}
            className="card-press relative -mt-12 shrink-0 rounded-full print:mt-0"
          >
            <ProfilePicture
              name={name}
              picture={user?.avatar}
              className="ring-card size-24 text-4xl ring-4"
            />
            <span
              aria-hidden
              className="bg-card text-primary border-border absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border shadow-sm"
            >
              <Pencil className="size-4" />
            </span>
          </button>

          <div className="min-w-0 flex-1 space-y-1.5 pt-3">
            {canRename ? (
              <ProfileName
                name={name}
                hint={t(isOwner ? 'account.nameHint' : 'account.nameHintCustomer')}
              />
            ) : (
              <h2 className="text-lg leading-tight font-bold break-words">{name}</h2>
            )}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              {user?.phone && (
                <span className="text-muted-foreground money-num text-sm">{user.phone}</span>
              )}
              {roles
                .filter((role) => role !== 'CUSTOMER')
                .map((role) => (
                  <Badge key={role} variant="secondary">
                    {t(`roles.${role}`)}
                  </Badge>
                ))}
            </div>
            {profile?.memberSince && (
              <p className="text-muted-foreground text-sm">
                {t('account.memberSince', { date: fmtMonth(profile.memberSince.slice(0, 7)) })}
              </p>
            )}
          </div>
        </div>
        {children}
      </div>
      <ChoosePicture
        name={name}
        picture={user?.avatar}
        open={choosing}
        onClose={() => setChoosing(false)}
      />
    </Card>
  )
}
