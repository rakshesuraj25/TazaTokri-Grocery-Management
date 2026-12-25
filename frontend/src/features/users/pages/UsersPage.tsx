import { useMemo, useState, type FormEvent } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Phone, UserPlus, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from '@/lib/zod'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { SearchBox } from '@/components/Filters'
import { FormMessage } from '@/components/FormMessage'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { accountApi } from '@/features/auth/api'
import { ALL_ROLES, normalizeRoles } from '@/features/auth/roles'
import { passwordSchema, phoneSchema } from '@/features/auth/schemas'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { useDeliveryPeople } from '@/features/delivery/hooks'
import { toApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { useRegisterUser } from '../hooks'

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'auth.nameRequired').max(100, 'auth.nameRequired'),
  phone: phoneSchema,
  email: z.string().trim().email('auth.invalidEmail').optional().or(z.literal('')),
  password: passwordSchema,
  roles: z.array(z.enum(['OWNER', 'STAFF', 'DELIVERY', 'CUSTOMER'])).min(1),
})
type RegisterForm = z.infer<typeof registerSchema>

export default function UsersPage() {
  const { t } = useTranslation()
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER') ?? false)

  return (
    <PageShell>
      <PageHeader
        title={t('nav.users')}
        breadcrumbs={[{ label: t('staff.groups.team') }, { label: t('nav.users') }]}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_28rem]">
        <div className="xl:sticky xl:top-18 xl:order-last">
          <AddPersonPanel />
        </div>
        <div className="min-w-0 space-y-4">
          <TeamPanel />
          {isOwner && <OwnerPhonePanel />}
        </div>
      </div>
    </PageShell>
  )
}

/** The person who is logged in, and the riders. The server does not list other staff yet. */
function TeamPanel() {
  const { t } = useTranslation()
  const currentUser = useAuthStore((s) => s.user)
  const deliveryPeople = useDeliveryPeople()
  const [search, setSearch] = useState('')

  const riders = useMemo(() => deliveryPeople.data ?? [], [deliveryPeople.data])
  const found = useMemo(() => {
    const q = search.trim().toLowerCase()
    return q
      ? riders.filter((p) => p.fullName.toLowerCase().includes(q) || p.phone.includes(q))
      : riders
  }, [riders, search])

  return (
    <Panel
      title={t('staff.users.existingTitle')}
      icon={<Users className="text-primary" aria-hidden />}
      description={t('staff.users.directoryNote')}
    >
      {riders.length > 6 && (
        <SearchBox value={search} onChange={setSearch} placeholder={t('common.search')} />
      )}

      {deliveryPeople.isLoading ? (
        <ListSkeleton rows={3} />
      ) : deliveryPeople.isError ? (
        <ErrorState onRetry={() => void deliveryPeople.refetch()} />
      ) : (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3">
          {currentUser && !search && (
            <PersonRow
              name={currentUser.fullName || currentUser.phone || t('staff.users.you')}
              phone={currentUser.phone ?? ''}
              roles={currentUser.roles}
              isYou
            />
          )}
          {found.map((p) => (
            <PersonRow key={String(p.id)} name={p.fullName} phone={p.phone} roles={['DELIVERY']} />
          ))}
        </ul>
      )}
      {search && found.length === 0 && <EmptyState compact title={t('common.noData')} />}
    </Panel>
  )
}

function PersonRow({
  name,
  phone,
  roles,
  isYou = false,
}: {
  name: string
  phone: string
  roles: Role[]
  isYou?: boolean
}) {
  const { t } = useTranslation()
  return (
    <li
      className={cn(
        'flex min-w-0 items-center justify-between gap-3 rounded-lg border p-3',
        isYou && 'bg-surface-subtle',
      )}
    >
      <div className="min-w-0">
        <p className="font-semibold break-words">
          {name}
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
        </p>
      </div>
      {!isYou && (
        <Button asChild variant="outline" size="icon" className="shrink-0">
          <a href={`tel:${phone}`} aria-label={`${t('common.call')}: ${name}`}>
            <Phone aria-hidden />
          </a>
        </Button>
      )}
    </li>
  )
}

function AddPersonPanel() {
  const { t } = useTranslation()
  const registerUser = useRegisterUser()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', phone: '', email: '', password: '', roles: ['STAFF'] },
  })
  const selectedRoles = watch('roles')
  const errorText = (field: 'fullName' | 'phone' | 'email' | 'password') => {
    const message = errors[field]?.message
    return message ? t(message) : undefined
  }

  const toggleRole = (role: Role) => {
    const next = selectedRoles.includes(role)
      ? selectedRoles.filter((r) => r !== role)
      : [...selectedRoles, role]
    if (next.length > 0) setValue('roles', next)
  }

  const onSubmit = (values: RegisterForm) => {
    setServerError(null)
    const fullName = values.fullName.trim()
    registerUser.mutate(
      {
        fullName,
        phone: values.phone.trim(),
        email: values.email?.trim() || undefined,
        password: values.password,
        roles: values.roles,
      },
      {
        onSuccess: () => {
          toast.success(t('staff.users.addedToast', { name: fullName }))
          reset()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <Panel
      title={t('staff.users.registerTitle')}
      icon={<UserPlus className="text-primary" aria-hidden />}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-1">
          <Field id="reg-name" label={t('auth.fullName')} error={errorText('fullName')}>
            <Input
              id="reg-name"
              autoComplete="off"
              aria-invalid={!!errors.fullName}
              {...register('fullName')}
            />
          </Field>
          <Field id="reg-phone" label={t('auth.phone')} error={errorText('phone')}>
            <Input
              id="reg-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              maxLength={10}
              placeholder={t('auth.phonePlaceholder')}
              aria-invalid={!!errors.phone}
              {...register('phone')}
            />
          </Field>
          <Field
            id="reg-email"
            label={`${t('common.email')} (${t('common.optional')})`}
            error={errorText('email')}
          >
            <Input
              id="reg-email"
              type="email"
              autoComplete="off"
              aria-invalid={!!errors.email}
              {...register('email')}
            />
          </Field>
          <Field id="reg-pass" label={t('auth.password')} error={errorText('password')}>
            <Input
              id="reg-pass"
              type="password"
              autoComplete="new-password"
              placeholder={t('auth.passwordPlaceholder')}
              aria-invalid={!!errors.password}
              {...register('password')}
            />
          </Field>
        </div>

        <fieldset className="space-y-1.5">
          <legend className="text-sm font-medium">{t('common.roles')}</legend>
          <div className="flex flex-wrap gap-2">
            {ALL_ROLES.map((role) => {
              const active = selectedRoles.includes(role)
              return (
                <label
                  key={role}
                  className={cn(
                    'inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors pointer-coarse:min-h-11',
                    active
                      ? 'bg-primary text-primary-foreground border-primary'
                      : 'bg-card hover:bg-secondary hover:border-primary/40',
                  )}
                >
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => toggleRole(role)}
                    className="size-4 rounded"
                  />
                  {t(`roles.${role}`)}
                </label>
              )
            })}
          </div>
        </fieldset>

        <FormMessage tone="error">{serverError}</FormMessage>
        <Button type="submit" className="w-full" loading={registerUser.isPending}>
          <UserPlus aria-hidden />
          {t('staff.users.registerTitle')}
        </Button>
      </form>
    </Panel>
  )
}

/** The owner's own login number. Needs the current password. */
function OwnerPhonePanel() {
  const { t } = useTranslation()
  const setUser = useAuthStore((s) => s.setUser)
  const [newPhone, setNewPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const phone = newPhone.trim()
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError(t('auth.invalidIndianMobile'))
      return
    }
    if (!password) {
      setError(t('auth.currentPasswordRequired'))
      return
    }
    setSaving(true)
    try {
      const res = await accountApi.updateOwnerPhone({ newPhone: phone, currentPassword: password })
      setUser(
        {
          userId: res.user.id,
          fullName: res.user.fullName,
          phone: res.user.phone,
          roles: normalizeRoles(res.user.roles),
          expiresInMinutes: res.expiresInMinutes,
        },
        res.token,
      )
      toast.success(res.message)
      setNewPhone('')
      setPassword('')
    } catch (err) {
      setError(toApiError(err).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Panel
      title={t('staff.users.ownerPhoneTitle')}
      icon={<Phone className="text-primary" aria-hidden />}
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <Field id="owner-new-phone" label={t('account.newPhone')}>
            <Input
              id="owner-new-phone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              placeholder={t('auth.phonePlaceholder')}
              value={newPhone}
              onChange={(e) => setNewPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
            />
          </Field>
          <Field id="owner-phone-password" label={t('auth.currentPassword')}>
            <Input
              id="owner-phone-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" loading={saving}>
            {t('staff.users.updateOwnerPhone')}
          </Button>
        </div>
        <FormMessage tone="error">{error}</FormMessage>
      </form>
    </Panel>
  )
}
