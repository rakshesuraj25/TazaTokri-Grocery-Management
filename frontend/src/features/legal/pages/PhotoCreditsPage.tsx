import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { VegetableImage } from '@/components/VegetableImage'
import { Card } from '@/components/ui/card'
import { DISH_PHOTOS, dishPhotoUrl } from '@/features/dishes/dishPhotos'
import { DISHES } from '@/features/dishes/dishes'
import { useVegetableName } from '@/hooks/useVegetableName'
import { PAGE_PHOTOS, PHOTO_CREDITS, type PhotoSource } from '../photoCredits'

/** Thanks the people whose photos we use, with the licence and the original, as those licences ask. */
export default function PhotoCreditsPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <PageShell className="max-w-3xl">
      <PageHeader title={t('legal.photoTitle')} subtitle={t('legal.photoText')} serif />
      <Card className="p-0">
        <ul className="divide-border/70 divide-y">
          {PHOTO_CREDITS.map(({ nameEn, ...photo }) => (
            <Credit
              key={nameEn}
              name={name({ nameEn })}
              photo={photo}
              picture={<VegetableImage nameEn={nameEn} className="shrink-0" />}
            />
          ))}
          {DISHES.map((dish) => {
            const photo = DISH_PHOTOS[dish.id]
            return (
              photo && (
                <Credit
                  key={dish.id}
                  name={name(dish)}
                  photo={photo}
                  picture={
                    <img
                      src={dishPhotoUrl(dish.id, 'small')}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="border-border/60 size-12 shrink-0 rounded-lg border object-cover"
                    />
                  }
                />
              )
            )
          })}
          {PAGE_PHOTOS.map(({ file, titleKey, ...photo }) => (
            <Credit
              key={file}
              name={t(titleKey)}
              photo={photo}
              picture={
                <img
                  src={`/pages/${file}.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  className="border-border/60 size-12 shrink-0 rounded-lg border object-cover"
                />
              }
            />
          ))}
        </ul>
      </Card>
    </PageShell>
  )
}

function Credit({
  name,
  photo: { author, licence, licenceUrl, source },
  picture,
}: {
  name: string
  photo: PhotoSource
  picture: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <li className="flex items-center gap-3 px-4 py-2 text-sm">
      {picture}
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{name}</span>
        <span className="text-muted-foreground break-words">
          {author} ·{' '}
          {licenceUrl ? (
            <a href={licenceUrl} target="_blank" rel="noreferrer" className="underline">
              {licence}
            </a>
          ) : (
            licence
          )}
        </span>
      </span>
      <a
        href={source}
        target="_blank"
        rel="noreferrer"
        className="text-primary inline-flex min-h-11 shrink-0 items-center font-semibold underline"
      >
        {t('legal.photoOriginal')}
      </a>
    </li>
  )
}
