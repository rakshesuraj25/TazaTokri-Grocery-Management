import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { FormMessage } from '@/components/FormMessage'
import { toApiError } from '@/lib/api'
import { useManualOtpOverride } from '../hooks'

/** `value` is kept with the order for later; the shop sees the translated words. The server wants 10 characters. */
const REASONS = [
  { value: 'Customer has no phone at hand', label: 'delivery.approveReasons.noPhone' },
  { value: 'Customer has no internet', label: 'delivery.approveReasons.noInternet' },
  { value: 'Family member took the bag', label: 'delivery.approveReasons.family' },
  { value: 'Left with neighbour or security', label: 'delivery.approveReasons.neighbour' },
] as const
const OTHER = 'other'
const SHORTEST = 10

/** Shop (OWNER/STAFF) approval to complete a delivery when the customer cannot give the code. */
export function ApproveWithoutCode({ orderId }: { orderId: number | string }) {
  const { t } = useTranslation()
  const override = useManualOtpOverride()
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState<string | null>(null)
  const [words, setWords] = useState('')
  const [approved, setApproved] = useState(false)
  const reason = choice === OTHER ? words.trim() : (choice ?? '')

  const change = (next: boolean) => {
    setOpen(next)
    setChoice(null)
    setWords('')
    override.reset()
  }

  const submit = () => {
    override.mutate(
      { orderId, reason },
      {
        onSuccess: () => {
          toast.success(t('delivery.approved'))
          change(false)
          setApproved(true)
        },
      },
    )
  }

  // The order list does not know about the approval, so the card itself remembers it.
  if (approved) {
    return (
      <p className="text-primary flex items-center gap-1.5 text-sm font-semibold">
        <ShieldCheck className="size-4 shrink-0" aria-hidden />
        {t('delivery.approved')}
      </p>
    )
  }

  return (
    <>
      <Button type="button" size="sm" variant="outline" onClick={() => change(true)}>
        <ShieldCheck aria-hidden />
        {t('delivery.approveWithoutCode')}
      </Button>
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t('delivery.approveTitle', { id: orderId })}</DialogTitle>
            <DialogDescription>{t('delivery.approveHint')}</DialogDescription>
          </DialogHeader>
          <div role="radiogroup" aria-label={t('delivery.approveWhy')} className="grid gap-2">
            {[...REASONS, { value: OTHER, label: 'delivery.approveReasons.other' }].map((r) => (
              <Button
                key={r.value}
                type="button"
                role="radio"
                aria-checked={choice === r.value}
                variant={choice === r.value ? 'default' : 'outline'}
                className="h-auto min-h-11 justify-start py-2 text-left whitespace-normal"
                onClick={() => setChoice(r.value)}
              >
                {t(r.label)}
              </Button>
            ))}
          </div>
          {choice === OTHER && (
            <div className="space-y-1.5">
              <Label htmlFor="approve-words">{t('delivery.approveReason')}</Label>
              <Input
                id="approve-words"
                autoFocus
                maxLength={255}
                value={words}
                onChange={(e) => setWords(e.target.value)}
              />
            </div>
          )}
          {override.error && (
            <FormMessage tone="error">{toApiError(override.error).message}</FormMessage>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => change(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              disabled={reason.length < SHORTEST}
              loading={override.isPending}
              onClick={submit}
            >
              {t('delivery.approveConfirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
