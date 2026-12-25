import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { toApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import type { OrderItemResponse } from '@/features/orders/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useMyComplaint, useSubmitComplaint } from '../hooks'

const REASONS = ['SPOILED', 'MISSING', 'LESS_WEIGHT', 'WRONG_ITEM'] as const
type Reason = (typeof REASONS)[number]

/** On a delivered order: report bad or missing items (within 24 hours, with a photo), or see the outcome. */
export function ReportProblemCard({
  orderId,
  items,
}: {
  orderId: number | string
  items: OrderItemResponse[]
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const complaint = useMyComplaint(orderId, true)
  const submit = useSubmitComplaint(orderId)
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string[]>([])
  const [reason, setReason] = useState<Reason | null>(null)
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (complaint.isLoading) return null

  const existing = complaint.data
  if (existing) {
    return (
      <Panel
        title={t('complaints.yourReport')}
        icon={<AlertTriangle className="text-turmeric-foreground" aria-hidden />}
        className="gap-1.5 text-sm"
        data-testid="complaint-status"
      >
        <p>{t(`complaints.status.${existing.status}`)}</p>
        {existing.status === 'APPROVED' && existing.approvedAmount != null && (
          <p>
            {t(
              existing.refundMethod === 'RAZORPAY'
                ? 'complaints.refundOnline'
                : 'complaints.refundUpi',
            )}{' '}
            <MoneyDisplay value={existing.approvedAmount} />
          </p>
        )}
        {existing.resolutionNote && (
          <p className="text-muted-foreground">{existing.resolutionNote}</p>
        )}
      </Panel>
    )
  }

  if (!open) {
    return (
      <Button variant="outline" className="w-full" onClick={() => setOpen(true)}>
        <AlertTriangle className="size-4" aria-hidden />
        {t('complaints.reportButton')}
      </Button>
    )
  }

  const send = () => {
    setError(null)
    if (chosen.length === 0) return setError(t('complaints.chooseItems'))
    // One tap is enough; the shop reads the reason in the customer's own words.
    const text = [reason && t(`complaints.reasons.${reason}`), description.trim()]
      .filter(Boolean)
      .join('. ')
    if (text.length < 10) return setError(t('complaints.describe'))
    if (!photo) return setError(t('complaints.photoRequired'))
    submit.mutate(
      { vegetableIds: chosen, description: text.slice(0, 500), photo },
      {
        onSuccess: () => toast.success(t('complaints.sent')),
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  return (
    <Panel
      title={t('complaints.reportButton')}
      icon={<AlertTriangle className="text-turmeric-foreground" aria-hidden />}
      description={t('complaints.reportHint')}
    >
      <fieldset className="text-sm">
        <legend className="mb-1 font-semibold">{t('complaints.whichItems')}</legend>
        <div className="grid grid-cols-1 gap-x-4 sm:max-lg:grid-cols-2">
          {items.map((item) => {
            const id = String(item.vegetableId)
            return (
              <label
                key={id}
                className="flex min-h-9 cursor-pointer items-center gap-2.5 pointer-coarse:min-h-11"
              >
                <input
                  type="checkbox"
                  className="accent-primary size-4.5 shrink-0"
                  checked={chosen.includes(id)}
                  onChange={(e) =>
                    setChosen((c) => (e.target.checked ? [...c, id] : c.filter((x) => x !== id)))
                  }
                />
                <span className="min-w-0 break-words">{name({ nameEn: item.vegetableName })}</span>
              </label>
            )
          })}
        </div>
      </fieldset>
      <fieldset className="text-sm">
        <legend className="mb-1.5 font-semibold">{t('complaints.whatWrong')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={reason === r}
              onClick={() => setReason(reason === r ? null : r)}
              className={cn(
                'min-h-11 rounded-lg border px-2.5 py-1.5 text-left leading-snug font-medium transition-colors',
                reason === r
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-border bg-card hover:border-primary/40',
              )}
            >
              {t(`complaints.reasons.${r}`)}
            </button>
          ))}
        </div>
      </fieldset>
      <Field id="complaint-description" label={t('complaints.moreDetails')}>
        <textarea
          id="complaint-description"
          className="border-input bg-card focus-visible:border-primary focus-visible:ring-ring/25 w-full rounded-lg border p-2.5 text-base focus-visible:ring-3 focus-visible:outline-none sm:text-sm"
          rows={2}
          maxLength={450}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field id="complaint-photo" label={t('complaints.photo')}>
        <input
          id="complaint-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="file:border-border file:bg-secondary file:text-secondary-foreground block w-full text-sm file:mr-3 file:min-h-10 file:rounded-lg file:border file:px-3 file:font-semibold"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        />
      </Field>
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
        <Button loading={submit.isPending} onClick={send}>
          {t('complaints.send')}
        </Button>
      </div>
    </Panel>
  )
}
