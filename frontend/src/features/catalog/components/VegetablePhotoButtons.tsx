import { useTranslation } from 'react-i18next'
import { OwnPhotoButtons } from '@/components/OwnPhotoButtons'
import { cutVegetablePhoto } from '@/lib/cropPhoto'
import { useVegetablePhoto } from '../hooks'

/** Camera and gallery for the shop's own photo of a vegetable. */
export function VegetablePhotoButtons({
  id,
  name,
  imageUrl,
}: {
  id: number
  name: string
  imageUrl?: string | null
}) {
  const { t } = useTranslation()
  return (
    <OwnPhotoButtons
      name={name}
      imageUrl={imageUrl}
      hint={t('staff.catalog.photo.fitHint')}
      cut={cutVegetablePhoto}
      change={useVegetablePhoto(id)}
    />
  )
}
