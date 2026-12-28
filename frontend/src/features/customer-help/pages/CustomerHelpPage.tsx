import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowRight, BadgeCheck, KeyRound, MessageCircle, X } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuthStore } from '@/features/auth/store'
import { buildWaMeUrl } from '@/features/notifications/whatsappTemplates'
import { ShopAlertsButton } from '@/features/push/components/ShopAlertsButton'
import { toApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/dates'
import { translateApiErrorMessage } from '@/lib/i18nFormatters'
import {
  useConfirmPhone,
  useMakePasswordCode,
  usePasswordRequests,
  useRefusePasswordRequest,
} from '../hooks'
import type { PasswordCode, PasswordHelpRequest } from '../types'

/** One-time codes for forgotten passwords and new numbers (owner), and phone checks (owner and staff). */
export default function CustomerHelpPage() {
  const { t } = useTranslation()
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER') ?? false)

  return (
    <PageShell>
      <PageHeader
        title={t('nav.customerHelp')}
        breadcrumbs={[{ label: t('staff.groups.orders') }, { label: t('nav.customerHelp') }]}
        // The phone of the owner also rings when somebody asks for a code.
        actions={isOwner && <ShopAlertsButton />}
      />
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
        {isOwner && <PasswordPanel />}
        <PhonePanel />
      </div>
    </PageShell>
  )
}

function PasswordPanel() {
  const { t } = useTranslation()
  const requests = usePasswordRequests(true)
  // Codes live only on this screen: the server keeps no readable copy.
  const [codes, setCodes] = useState<Record<number, PasswordCode>>({})

  return (
    <Panel
      title={t('customerHelp.passwordTitle')}
      description={t('customerHelp.passwordHint')}
      icon={<KeyRound className="text-primary" aria-hidden />}
      data-testid="password-help"
    >
      {requests.isPending ? (
        <ListSkeleton rows={2} />
      ) : requests.isError ? (
        <ErrorState onRetry={() => void requests.refetch()} />
      ) : requests.data.length === 0 ? (
        <EmptyState compact title={t('customerHelp.noRequests')} />
      ) : (
        <ul className="space-y-3">
          {requests.data.map((r) => (
            <RequestRow
              key={r.id}
              request={r}
              code={codes[r.id]}
              onCode={(code) => setCodes((all) => ({ ...all, [r.id]: code }))}
            />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function RequestRow({
  request,
  code,
  onCode,
}: {
  request: PasswordHelpRequest
  code?: PasswordCode
  onCode: (code: PasswordCode) => void
}) {
  const { t } = useTranslation()
  const makeCode = useMakePasswordCode()
  const refuse = useRefusePasswordRequest()
  const showError = (err: unknown) => toast.error(translateApiErrorMessage(err, t))

  const message = code
    ? t(request.newPhone ? 'customerHelp.numberMessage' : 'customerHelp.codeMessage', {
        code: code.code,
        minutes: code.validMinutes,
      })
    : ''

  return (
    <li className="space-y-3 rounded-lg border p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold break-words">{request.fullName}</p>
          <p className="text-sm">
            {t(request.newPhone ? 'customerHelp.wantsNumber' : 'customerHelp.forgotPassword')}
          </p>
          <p className="money-num text-muted-foreground flex flex-wrap items-center gap-x-1.5 text-sm">
            {request.phone}
            {request.newPhone && (
              <>
                <ArrowRight className="size-3.5" aria-label={t('customerHelp.newNumber')} />
                <strong className="text-foreground">{request.newPhone}</strong>
              </>
            )}
          </p>
          <p className="text-muted-foreground text-xs">
            {t('customerHelp.askedAt', { time: fmtDateTime(request.requestedAt) })}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 pointer-coarse:h-11"
          loading={refuse.isPending}
          onClick={() => refuse.mutate(request.id, { onError: showError })}
        >
          <X aria-hidden />
          {t('customerHelp.refuse')}
        </Button>
      </div>

      {code ? (
        <div className="bg-secondary/60 space-y-2 rounded-lg p-3">
          <p className="text-sm">
            {t('customerHelp.codeLabel')}{' '}
            <strong className="money-num text-lg tracking-widest">{code.code}</strong>
          </p>
          <Button asChild className="w-full sm:w-auto">
            <a href={buildWaMeUrl(code.phone, message)} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden />
              {t('customerHelp.sendCode', { phone: code.phone })}
            </a>
          </Button>
          <p className="text-muted-foreground text-xs">{t('customerHelp.sendOnlyHere')}</p>
        </div>
      ) : (
        <>
          {request.newPhone && (
            <p className="text-muted-foreground text-xs">{t('customerHelp.callOldNumber')}</p>
          )}
          <Button
            className="w-full sm:w-auto"
            loading={makeCode.isPending}
            onClick={() => makeCode.mutate(request.id, { onSuccess: onCode, onError: showError })}
          >
            <KeyRound aria-hidden />
            {request.codeExpiresAt ? t('customerHelp.newCode') : t('customerHelp.makeCode')}
          </Button>
        </>
      )}
    </li>
  )
}

function PhonePanel() {
  const { t } = useTranslation()
  const confirm = useConfirmPhone()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setDone(null)
    if (!/^[6-9]\d{9}$/.test(phone)) {
      setError(t('auth.invalidIndianMobile'))
      return
    }
    if (!/^\d{6}$/.test(code)) {
      setError(t('auth.otpSixDigits'))
      return
    }
    confirm.mutate(
      { phone, code },
      {
        onSuccess: (person) => {
          setDone(t('customerHelp.phoneDone', { name: person.fullName }))
          setPhone('')
          setCode('')
        },
        onError: (err) => {
          const { status, message } = toApiError(err)
          setError(status === 400 ? t('customerHelp.phoneMismatch') : message)
        },
      },
    )
  }

  return (
    <Panel
      title={t('customerHelp.phoneTitle')}
      description={t('customerHelp.phoneHint')}
      icon={<BadgeCheck className="text-primary" aria-hidden />}
      data-testid="phone-check"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field id="check-phone" label={t('customerHelp.senderNumber')}>
            <Input
              id="check-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              placeholder={t('auth.phonePlaceholder')}
              value={phone}
              // Pasted from WhatsApp the number is "+91 98765 43210": keep the last ten digits.
              onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(-10))}
            />
          </Field>
          <Field id="check-code" label={t('customerHelp.codeInMessage')}>
            <Input
              id="check-code"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            />
          </Field>
        </div>
        <FormMessage tone="error">{error}</FormMessage>
        <FormMessage tone="success">{done}</FormMessage>
        <Button type="submit" className="w-full sm:w-auto" loading={confirm.isPending}>
          <BadgeCheck aria-hidden />
          {t('customerHelp.checkBtn')}
        </Button>
      </form>
    </Panel>
  )
}
