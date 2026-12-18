import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { toApiError } from '@/lib/api'
import type { OrderItemResponse } from '@/features/orders/types'
import { useMyComplaint, useSubmitComplaint } from '../hooks'

/** On a delivered order: report bad or missing items (within 24 hours, with a photo), or see the outcome. */
export function ReportProblemCard({ orderId, items }: { orderId: number | string; items: OrderItemResponse[] }) {
  const { t } = useTranslation()
  const complaint = useMyComplaint(orderId, true)
  const submit = useSubmitComplaint(orderId)
  const [open, setOpen] = useState(false)
  const [chosen, setChosen] = useState<string[]>([])
  const [description, setDescription] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (complaint.isLoading) return null

  const existing = complaint.data
  if (existing) {
    return (
      <Card className="space-y-1 p-4 text-sm" data-testid="complaint-status">
        <p className="font-display font-bold">{t('complaints.yourReport')}</p>
        <p>{t(`complaints.status.${existing.status}`)}</p>
        {existing.status === 'APPROVED' && existing.approvedAmount != null && (
          <p>
            {t(existing.refundMethod === 'RAZORPAY' ? 'complaints.refundOnline' : 'complaints.refundUpi')}{' '}
            <MoneyDisplay value={existing.approvedAmount} />
          </p>
        )}
        {existing.resolutionNote && <p className="text-muted-foreground">{existing.resolutionNote}</p>}
      </Card>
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
    if (description.trim().length < 10) return setError(t('complaints.describe'))
    if (!photo) return setError(t('complaints.photoRequired'))
    submit.mutate(
      { vegetableIds: chosen, description, photo },
      {
        onSuccess: () => toast.success(t('complaints.sent')),
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  return (
    <Card className="space-y-3 p-4 text-sm">
      <div>
        <h2 className="font-display font-bold">{t('complaints.reportButton')}</h2>
        <p className="text-muted-foreground text-xs">{t('complaints.reportHint')}</p>
      </div>
      {error && (
        <p role="alert" className="bg-tomato-light text-tomato rounded-lg p-2">
          {error}
        </p>
      )}
      <fieldset className="space-y-1.5">
        <legend className="mb-1 font-semibold">{t('complaints.whichItems')}</legend>
        {items.map((item) => {
          const id = String(item.vegetableId)
          return (
            <label key={id} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={chosen.includes(id)}
                onChange={(e) => setChosen((c) => (e.target.checked ? [...c, id] : c.filter((x) => x !== id)))}
              />
              {item.vegetableName}
            </label>
          )
        })}
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor="complaint-description">{t('complaints.whatWrong')}</Label>
        <textarea
          id="complaint-description"
          className="border-input bg-card w-full rounded-lg border p-2"
          rows={3}
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="complaint-photo">{t('complaints.photo')}</Label>
        <input
          id="complaint-photo"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => setOpen(false)}>
          {t('common.cancel')}
        </Button>
        <Button loading={submit.isPending} onClick={send}>
          {t('complaints.send')}
        </Button>
      </div>
    </Card>
  )
}
