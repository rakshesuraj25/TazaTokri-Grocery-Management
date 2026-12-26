import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { LogIn, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import type { Role } from '@/features/auth/types'
import { toApiError } from '@/lib/api'
import { useChangeWorker, useSwitchLogin } from '../hooks'
import type { TeamMember } from '../types'
import { RoleChips } from './RoleChips'

const WORK: readonly Role[] = ['STAFF', 'DELIVERY']

/** A worker's name and work, and a switch that stops their login. */
export function WorkerDialog({ person, onClose }: { person: TeamMember; onClose: () => void }) {
  const { t } = useTranslation()
  const change = useChangeWorker(person.id)
  const login = useSwitchLogin(person.id)
  const [fullName, setFullName] = useState(person.fullName)
  const [roles, setRoles] = useState(person.roles.filter((role) => WORK.includes(role)))
  const [error, setError] = useState<string | null>(null)

  const done = (message: string) => {
    toast.success(message)
    onClose()
  }
  const showError = (err: unknown) => setError(toApiError(err).message)

  const save = (e: FormEvent) => {
    e.preventDefault()
    if (fullName.trim().length < 2) {
      setError(t('auth.nameRequired'))
      return
    }
    setError(null)
    change.mutate(
      { fullName: fullName.trim(), roles },
      { onSuccess: () => done(t('staff.users.saved')), onError: showError },
    )
  }

  const switchLogin = () => {
    setError(null)
    const on = !person.active
    login.mutate(on, {
      onSuccess: () =>
        done(
          t(on ? 'staff.users.switchedOn' : 'staff.users.switchedOff', { name: person.fullName }),
        ),
      onError: showError,
    })
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{person.fullName}</DialogTitle>
          <DialogDescription className="money-num">{person.phone}</DialogDescription>
        </DialogHeader>

        <form onSubmit={save} noValidate className="space-y-4">
          <Field id="worker-name" label={t('auth.fullName')}>
            <Input
              id="worker-name"
              autoComplete="off"
              maxLength={100}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <RoleChips
            label={t('staff.users.work')}
            options={WORK}
            value={roles}
            onChange={setRoles}
          />
          <FormMessage tone="error">{error}</FormMessage>
          <Button type="submit" className="w-full" loading={change.isPending}>
            {t('common.save')}
          </Button>
        </form>

        <div className="space-y-3 border-t pt-4">
          <p className="text-muted-foreground text-sm">
            {t(person.active ? 'staff.users.switchOffHint' : 'staff.users.switchOnHint')}
          </p>
          <Button
            type="button"
            variant="outline"
            className={person.active ? 'text-tomato border-tomato/40 w-full' : 'w-full'}
            loading={login.isPending}
            onClick={switchLogin}
          >
            {person.active ? <UserX aria-hidden /> : <LogIn aria-hidden />}
            {t(person.active ? 'staff.users.switchOff' : 'staff.users.switchOn')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
