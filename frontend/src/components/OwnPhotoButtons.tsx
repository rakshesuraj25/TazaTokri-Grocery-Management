import { useState, type ChangeEvent } from 'react'
import type { UseMutationResult } from '@tanstack/react-query'
import { Camera, ImageUp, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { FitPhoto } from '@/components/FitPhoto'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { CropBox } from '@/lib/cropPhoto'
import { isOwnPhoto } from '@/lib/ownPhoto'
import { cn } from '@/lib/utils'

const FILE_BUTTON =
  'has-focus-visible:ring-ring/40 min-w-fit pointer-coarse:min-w-fit flex-1 cursor-pointer gap-1.5 px-2 has-focus-visible:ring-3'

/** The shop's own photo: from the camera or the gallery, new as often as you like. */
export function OwnPhotoButtons({
  name,
  imageUrl,
  hint,
  cut,
  change,
  className,
}: {
  name: string
  /** The photo that shows now. */
  imageUrl?: string | null
  /** What to do in the window that cuts out the photo. */
  hint: string
  /** Makes the chosen part of the photo small enough to send. */
  cut: (img: HTMLImageElement, box: CropBox) => Promise<Blob>
  /** Saves the photo, or takes the own photo away (`null`). */
  change: UseMutationResult<unknown, Error, Blob | null>
  className?: string
}) {
  const { t } = useTranslation()
  const [photo, setPhoto] = useState<File | null>(null)
  const [removing, setRemoving] = useState(false)

  const takeFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so that the same photo can be chosen again
    if (file) setPhoto(file)
  }
  const unreadable = () => {
    setPhoto(null)
    toast.error(t('account.photo.unreadable'))
  }
  const use = async (img: HTMLImageElement, box: CropBox) => {
    try {
      change.mutate(await cut(img, box), {
        onSuccess: () => {
          setPhoto(null)
          toast.success(t('staff.catalog.photo.saved', { name }))
        },
      })
    } catch {
      unreadable()
    }
  }
  const remove = () =>
    change.mutate(null, {
      onSuccess: () => {
        setRemoving(false)
        toast.success(t('staff.catalog.photo.removed'))
      },
    })

  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {/* On a PC this would only open the same window of files again. */}
      <Button asChild size="sm" className={cn(FILE_BUTTON, 'hidden pointer-coarse:inline-flex')}>
        <label>
          <Camera aria-hidden />
          <span aria-hidden>{t('staff.catalog.photo.camera')}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            aria-label={t('staff.catalog.photo.cameraFor', { name })}
            onChange={takeFile}
            className="sr-only"
          />
        </label>
      </Button>
      <Button asChild size="sm" variant="outline" className={FILE_BUTTON}>
        <label>
          <ImageUp aria-hidden />
          <span aria-hidden className="pointer-coarse:hidden">
            {t('staff.catalog.photo.new')}
          </span>
          <span aria-hidden className="hidden pointer-coarse:inline">
            {t('staff.catalog.photo.gallery')}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label={t('staff.catalog.photo.galleryFor', { name })}
            onChange={takeFile}
            className="sr-only"
          />
        </label>
      </Button>
      {isOwnPhoto(imageUrl) && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t('staff.catalog.photo.removeFor', { name })}
          title={t('staff.catalog.photo.remove')}
          onClick={() => setRemoving(true)}
        >
          <Trash2 aria-hidden />
        </Button>
      )}

      <Dialog
        open={photo !== null || removing}
        onOpenChange={(open) => {
          if (open || change.isPending) return
          setPhoto(null)
          setRemoving(false)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{name}</DialogTitle>
            <DialogDescription>
              {photo ? hint : t('staff.catalog.photo.removeHint')}
            </DialogDescription>
          </DialogHeader>
          {photo ? (
            <FitPhoto
              photo={photo}
              label={t('staff.catalog.photo.window')}
              saving={change.isPending}
              onUnreadable={unreadable}
              onBack={() => setPhoto(null)}
              onUse={(img, box) => void use(img, box)}
            />
          ) : (
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={change.isPending}
                onClick={() => setRemoving(false)}
              >
                {t('common.cancel')}
              </Button>
              <Button
                type="button"
                variant="destructive"
                loading={change.isPending}
                onClick={remove}
              >
                {t('staff.catalog.photo.remove')}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
