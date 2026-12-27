import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Camera } from 'lucide-react'
import { toast } from 'sonner'
import { FormMessage } from '@/components/FormMessage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { translateApiErrorMessage } from '@/lib/i18nFormatters'
import { deliveryApi } from '../api'
import { useSendBagPhoto } from '../hooks'
import type { DeliveryOrder } from '../types'

/**
 * The rider may take a photo of the bag at the door. It is sent at once and never holds up the delivery: when the
 * connection is bad, "Delivered" still works without it.
 */
export function TakeBagPhoto({ order }: { order: DeliveryOrder }) {
  const { t } = useTranslation()
  const send = useSendBagPhoto()
  const taken = send.isSuccess || Boolean(order.hasProofPhoto)

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const photo = e.target.files?.[0]
    e.target.value = '' // the same photo can be chosen again
    if (photo) send.mutate({ orderId: order.orderId, photo })
  }

  return (
    <div className="border-border space-y-2.5 rounded-lg border p-3" data-testid="bag-photo">
      <p className="flex flex-wrap items-center gap-2 text-sm font-bold">
        <Camera className="text-primary size-4" aria-hidden />
        {t('delivery.bagPhoto')}
        {taken && <Badge variant="success">{t('delivery.photoSaved')}</Badge>}
      </p>
      <p className="text-muted-foreground text-sm">{t('delivery.bagPhotoHint')}</p>
      {send.isError && <FormMessage tone="error">{t('delivery.photoNotSent')}</FormMessage>}
      <Button
        asChild
        size="sm"
        variant="outline"
        className="focus-within:ring-ring/40 cursor-pointer focus-within:ring-2 pointer-coarse:h-11"
      >
        <label aria-disabled={send.isPending}>
          <Camera aria-hidden />
          {send.isPending
            ? t('common.loading')
            : t(taken ? 'delivery.takeAgain' : 'delivery.takePhoto')}
          <input
            type="file"
            accept="image/*"
            capture="environment"
            disabled={send.isPending}
            onChange={handlePhoto}
            className="sr-only"
          />
        </label>
      </Button>
    </div>
  )
}

/** For the shop: opens the photo that the rider took. */
export function SeeBagPhoto({
  orderId,
  evidenceId,
}: {
  orderId: number | string
  evidenceId: number | string
}) {
  const { t } = useTranslation()
  const [photo, setPhoto] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const show = () => {
    setLoading(true)
    deliveryApi
      .bagPhoto(orderId, evidenceId)
      .then(setPhoto)
      .catch((err: unknown) => toast.error(translateApiErrorMessage(err, t)))
      .finally(() => setLoading(false))
  }

  const close = () => {
    if (photo) URL.revokeObjectURL(photo)
    setPhoto(null)
  }

  return (
    <>
      <Button size="sm" variant="outline" className="touch-target" loading={loading} onClick={show}>
        <Camera aria-hidden />
        {t('delivery.seePhoto')}
      </Button>
      <Dialog open={photo !== null} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('delivery.bagPhotoOf', { id: orderId })}</DialogTitle>
          </DialogHeader>
          {photo && (
            <img
              src={photo}
              alt={t('delivery.bagPhotoOf', { id: orderId })}
              className="max-h-[70dvh] w-full rounded-lg object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
