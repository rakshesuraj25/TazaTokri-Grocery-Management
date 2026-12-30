import { useTranslation } from 'react-i18next'
import { OwnPhotoButtons } from '@/components/OwnPhotoButtons'
import { PhotoList } from '@/features/catalog/components/PhotoList'
import { useVegetableName } from '@/hooks/useVegetableName'
import { cutDishPhoto } from '@/lib/cropPhoto'
import { DISH_PHOTOS } from '../dishPhotos'
import { mainParts } from '../dishPlan'
import { DISHES } from '../dishes'
import { useDishPhoto, useOwnDishPhotos } from '../ownPhotos'
import { DishPhoto } from './DishPhoto'

/** The photos of all dishes: the owner can put an own photo in the place of each one. */
export function DishPhotoList() {
  const own = useOwnDishPhotos()
  return (
    <PhotoList
      rows={DISHES.map((dish) => ({
        key: dish.id,
        names: dish,
        imageUrl: own[dish.id],
        hasPhoto: Boolean(own[dish.id] ?? DISH_PHOTOS[dish.id]),
        picture: (
          <span className="border-border/60 block aspect-square overflow-hidden rounded-xl border">
            <DishPhoto dish={dish} slugs={mainParts(dish).map(([slug]) => slug)} />
          </span>
        ),
        buttons: <DishPhotoButtons id={dish.id} names={dish} imageUrl={own[dish.id]} />,
      }))}
    />
  )
}

function DishPhotoButtons({
  id,
  names,
  imageUrl,
}: {
  id: string
  names: (typeof DISHES)[number]
  imageUrl?: string
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <OwnPhotoButtons
      name={name(names)}
      imageUrl={imageUrl}
      hint={t('staff.catalog.photo.fitDishHint')}
      cut={cutDishPhoto}
      change={useDishPhoto(id)}
    />
  )
}
