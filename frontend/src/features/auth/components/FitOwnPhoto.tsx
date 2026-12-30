import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { FitPhoto } from '@/components/FitPhoto'
import { cutProfilePhoto, type CropBox } from '@/lib/cropPhoto'
import { useSaveOwnPhoto } from '../hooks'

/** Your photo behind a round window; only what is in the window is saved. */
export function FitOwnPhoto({
  photo,
  onUnreadable,
  onBack,
  onSaved,
}: {
  photo: File
  onUnreadable: () => void
  onBack: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const save = useSaveOwnPhoto()

  const use = async (img: HTMLImageElement, box: CropBox) => {
    try {
      save.mutate(await cutProfilePhoto(img, box), { onSuccess: onSaved })
    } catch {
      toast.error(t('account.photo.unreadable'))
    }
  }

  return (
    <FitPhoto
      photo={photo}
      label={t('account.photo.window')}
      round
      saving={save.isPending}
      onUnreadable={onUnreadable}
      onBack={onBack}
      onUse={(img, box) => void use(img, box)}
    />
  )
}
