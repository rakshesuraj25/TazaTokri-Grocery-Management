import { useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { Phone, UserPlus } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { z } from '@/lib/zod'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChangePhoneForm } from '@/features/auth/components/ChangePhoneForm'
import { ALL_ROLES } from '@/features/auth/roles'
import { passwordSchema, phoneSchema } from '@/features/auth/schemas'
import { useAuthStore } from '@/features/auth/store'
import { translateApiErrorMessage } from '@/lib/i18nFormatters'
import { RoleChips } from '../components/RoleChips'
import { TeamPanel } from '../components/TeamPanel'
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
        <div className="min-w-0 space-y-4">
          <TeamPanel />
          {isOwner && (
            <Panel
              title={t('staff.users.ownerPhoneTitle')}
              icon={<Phone className="text-primary" aria-hidden />}
            >
              <div className="max-w-md">
                <ChangePhoneForm />
              </div>
            </Panel>
          )}
        </div>
        <div className="xl:sticky xl:top-18">
          <AddPersonPanel />
        </div>
      </div>
    </PageShell>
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
        onError: (err) => setServerError(translateApiErrorMessage(err, t)),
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

        <RoleChips
          label={t('common.roles')}
          options={ALL_ROLES}
          value={selectedRoles}
          onChange={(roles) => setValue('roles', roles)}
        />

        <FormMessage tone="error">{serverError}</FormMessage>
        <Button type="submit" className="w-full" loading={registerUser.isPending}>
          <UserPlus aria-hidden />
          {t('staff.users.registerTitle')}
        </Button>
      </form>
    </Panel>
  )
}
