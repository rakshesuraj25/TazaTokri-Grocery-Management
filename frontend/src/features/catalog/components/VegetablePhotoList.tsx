import { useCallback, useMemo, useState } from 'react'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { useVegetables } from '../hooks'
import { EXPECTED_VEGETABLE_IMAGES, vegetableSlug } from '../vegetableImages'
import { PhotoList, type PhotoRow } from './PhotoList'
import { VegetablePhotoButtons } from './VegetablePhotoButtons'

/** The photos of the shop's vegetables, and of the ones the app knows and the shop does not have yet. */
export function VegetablePhotoList() {
  const { name } = useVegetableName()
  const vegetables = useVegetables()
  const [hasPhoto, setHasPhoto] = useState<Record<string, boolean>>({})

  const seen = useCallback((slug: string, isPhoto: boolean) => {
    setHasPhoto((prev) => (prev[slug] === isPhoto ? prev : { ...prev, [slug]: isPhoto }))
  }, [])

  const rows = useMemo(() => {
    const live = new Map((vegetables.data ?? []).map((v) => [vegetableSlug(v.nameEn), v]))
    const standard = new Map(EXPECTED_VEGETABLE_IMAGES.map(({ slug, nameEn }) => [slug, nameEn]))
    const names = new Map(standard)
    live.forEach((v, slug) => names.set(slug, v.nameEn))

    return [...names]
      .sort(([, a], [, b]) => a.localeCompare(b))
      .map(([slug, nameEn]): PhotoRow => {
        const v = live.get(slug)
        const all = { nameEn, nameMr: v?.nameMr ?? undefined, nameHi: v?.nameHi ?? undefined }
        return {
          key: slug,
          names: all,
          imageUrl: v?.imageUrl,
          // Pictures load only when they come into view, so until then this is what we expect to see.
          hasPhoto: hasPhoto[slug] ?? (standard.has(slug) || Boolean(v?.imageUrl)),
          picture: (
            <VegetableImage
              {...all}
              imageUrl={v?.imageUrl}
              category={v?.categoryName}
              alt={name(all)}
              size="card"
              onStatusChange={(status) => seen(slug, status === 'photo')}
            />
          ),
          buttons: v && <VegetablePhotoButtons id={v.id} name={name(all)} imageUrl={v.imageUrl} />,
          editTo: v && `/staff/catalog/${v.id}`,
        }
      })
  }, [vegetables.data, hasPhoto, name, seen])

  return <PhotoList rows={rows} />
}
