import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Pencil, Phone, Users } from 'lucide-react'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { SearchBox } from '@/components/Filters'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ProfilePicture } from '@/features/auth/components/ProfilePicture'
import { useAuthStore } from '@/features/auth/store'
import { cn } from '@/lib/utils'
import { useTeam } from '../hooks'
import type { TeamMember } from '../types'
import { WorkerDialog } from './WorkerDialog'

/** Everybody who can log in to the shop side. Stopped logins come last. */
export function TeamPanel() {
  const { t } = useTranslation()
  const { data: team = [], isPending, isError, refetch } = useTeam()
  const [search, setSearch] = useState('')
  const [changing, setChanging] = useState<TeamMember | null>(null)

  const wanted = search.trim().toLowerCase()
  const found = team.filter(
    (p) => p.fullName.toLowerCase().includes(wanted) || p.phone.includes(wanted),
  )

  return (
    <Panel
      title={t('staff.users.existingTitle')}
      icon={<Users className="text-primary" aria-hidden />}
      description={t('staff.users.directoryNote')}
    >
      {team.length > 6 && (
        <SearchBox value={search} onChange={setSearch} placeholder={t('common.search')} />
      )}

      {isPending ? (
        <ListSkeleton rows={3} />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        // As many columns as fit: a card needs room for a phone number beside its two buttons.
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(18rem,100%),1fr))] gap-2">
          {found.map((person) => (
            <PersonRow
              key={person.id}
              person={person}
              onChange={person.roles.includes('OWNER') ? undefined : () => setChanging(person)}
            />
          ))}
        </ul>
      )}
      {!isPending && !isError && found.length === 0 && (
        <EmptyState compact title={t('common.noData')} />
      )}
      {changing && (
        <WorkerDialog key={changing.id} person={changing} onClose={() => setChanging(null)} />
      )}
    </Panel>
  )
}

function PersonRow({ person, onChange }: { person: TeamMember; onChange?: () => void }) {
  const { t } = useTranslation()
  const isYou = useAuthStore((s) => String(s.user?.userId) === String(person.id))
  const { fullName, phone, roles, avatar, active } = person
  return (
    <li
      data-testid={`person-${person.id}`}
      className={cn(
        'flex min-w-0 items-center gap-3 rounded-lg border p-3',
        (isYou || !active) && 'bg-surface-subtle',
      )}
    >
      <ProfilePicture
        name={fullName}
        picture={avatar}
        teamMemberId={person.id}
        className={cn('size-10', !active && 'opacity-50 grayscale')}
      />
      <div className="min-w-0 flex-1">
        <p className="leading-snug font-semibold break-words">
          {fullName}
          {isYou && (
            <span className="text-muted-foreground font-normal"> ({t('staff.users.you')})</span>
          )}
        </p>
        <p className="text-muted-foreground money-num text-sm">{phone}</p>
        <p className="mt-1 flex flex-wrap gap-1">
          {roles.map((role) => (
            <Badge key={role} variant={isYou ? 'default' : 'secondary'}>
              {t(`roles.${role}`)}
            </Badge>
          ))}
          {!active && <Badge variant="destructive">{t('staff.users.loginOff')}</Badge>}
        </p>
      </div>
      <div className="flex shrink-0 gap-1.5">
        {!isYou && (
          <Button asChild variant="outline" size="icon">
            <a href={`tel:${phone}`} aria-label={`${t('common.call')}: ${fullName}`}>
              <Phone aria-hidden />
            </a>
          </Button>
        )}
        {onChange && (
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onChange}
            aria-label={`${t('common.edit')}: ${fullName}`}
          >
            <Pencil aria-hidden />
          </Button>
        )}
      </div>
    </li>
  )
}
