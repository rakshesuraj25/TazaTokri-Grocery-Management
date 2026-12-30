import { useCallback, useMemo, useState } from 'react'
import { Camera, ImageIcon, Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDayMonth } from '@/lib/dates'
import { ProductsTabs } from '../components/ProductsTabs'
import { VegetablePhotoButtons } from '../components/VegetablePhotoButtons'
import { useVegetables } from '../hooks'
import {
  EXPECTED_VEGETABLE_IMAGES,
  isPhotoOfToday,
  ownPhotoTakenAt,
  vegetableSlug,
} from '../vegetableImages'

type PhotoStatus = 'photo' | 'illustration'

/** New photos from the camera or the gallery, and which vegetables still show a drawing. */
export default function CatalogImagesPage() {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const vegetables = useVegetables()

  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'today' | PhotoStatus>('all')
  const [statusBySlug, setStatusBySlug] = useState<Record<string, PhotoStatus>>({})

  const handleStatusChange = useCallback((slug: string, status: PhotoStatus) => {
    setStatusBySlug((prev) => (prev[slug] === status ? prev : { ...prev, [slug]: status }))
  }, [])

  const rows = useMemo(() => {
    const live = new Map((vegetables.data ?? []).map((v) => [vegetableSlug(v.nameEn), v]))
    const ownPhotos = new Set(EXPECTED_VEGETABLE_IMAGES.map((entry) => entry.slug))
    const names = new Map(EXPECTED_VEGETABLE_IMAGES.map((entry) => [entry.slug, entry.nameEn]))
    live.forEach((v, slug) => names.set(slug, v.nameEn))

    return [...names]
      .map(([slug, nameEn]) => {
        const v = live.get(slug)
        return {
          slug,
          id: v?.id,
          names: { nameEn, nameMr: v?.nameMr ?? undefined, nameHi: v?.nameHi ?? undefined },
          imageUrl: v?.imageUrl,
          ownFrom: ownPhotoTakenAt(v?.imageUrl),
          today: isPhotoOfToday(v?.imageUrl),
          categoryName: v?.categoryName,
          // Pictures load only when they come into view, so until then this is what we expect to see.
          status:
            statusBySlug[slug] ?? (ownPhotos.has(slug) || v?.imageUrl ? 'photo' : 'illustration'),
        }
      })
      .sort((a, b) => a.names.nameEn.localeCompare(b.names.nameEn))
  }, [vegetables.data, statusBySlug])

  const photoCount = rows.filter((r) => r.status === 'photo').length
  const q = search.trim().toLowerCase()
  const filtered = rows.filter(
    (r) =>
      (filter === 'all' || (filter === 'today' ? r.today : r.status === filter)) &&
      (!q || Object.values(r.names).some((text) => text?.toLowerCase().includes(q))),
  )

  return (
    <PageShell>
      <PageHeader
        title={t('staff.catalog.imagesTitle')}
        count={rows.length}
        breadcrumbs={[
          { label: t('staff.catalog.title'), to: '/staff/catalog' },
          { label: t('staff.catalog.imagesTitle') },
        ]}
        tabs={<ProductsTabs />}
      />
      <p className="text-muted-foreground text-sm">{t('staff.catalog.imagesHint')}</p>

      <StickyBar
        search={
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('staff.catalog.imagesSearchPlaceholder')}
          />
        }
      >
        <FilterChips
          label={t('staff.catalog.imagesTitle')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: t('common.all'), count: rows.length },
            {
              value: 'today',
              label: t('staff.catalog.photo.today'),
              count: rows.filter((r) => r.today).length,
            },
            { value: 'photo', label: t('staff.catalog.photoStatusPhoto'), count: photoCount },
            {
              value: 'illustration',
              label: t('staff.catalog.photoStatusIllustration'),
              count: rows.length - photoCount,
            },
          ]}
        />
      </StickyBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ImageIcon className="size-7" aria-hidden />}
          title={t('shop.noSearchMatch')}
          actionLabel={t('shop.clearFilters')}
          onAction={() => {
            setSearch('')
            setFilter('all')
          }}
        />
      ) : (
        <CardGrid min="10rem">
          {filtered.map((item) => {
            const label = name(item.names)
            const otherName = subtitle(item.names)
            return (
              <Card key={item.slug} className="flex flex-col gap-2 p-2.5">
                <VegetableImage
                  {...item.names}
                  imageUrl={item.imageUrl}
                  category={item.categoryName}
                  alt={label}
                  size="card"
                  onStatusChange={(status) => handleStatusChange(item.slug, status)}
                />
                <div className="min-w-0 flex-1">
                  <h2 className="line-clamp-2 text-sm font-bold break-words">{label}</h2>
                  {otherName && (
                    <p className="text-muted-foreground line-clamp-2 text-xs break-words">
                      {otherName}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between gap-1">
                  <Badge
                    variant={item.status === 'photo' ? 'success' : 'warning'}
                    className="min-w-0 whitespace-normal"
                  >
                    {item.status === 'photo' ? (
                      <Camera className="size-3" aria-hidden />
                    ) : (
                      <ImageIcon className="size-3" aria-hidden />
                    )}
                    {item.today
                      ? t('staff.catalog.photo.today')
                      : item.ownFrom
                        ? t('staff.catalog.photo.own', { date: fmtDayMonth(item.ownFrom) })
                        : item.status === 'photo'
                          ? t('staff.catalog.photoStatusPhoto')
                          : t('staff.catalog.photoStatusIllustration')}
                  </Badge>
                  {item.id && (
                    <Button asChild variant="ghost" size="icon" className="shrink-0">
                      <Link
                        to={`/staff/catalog/${item.id}`}
                        aria-label={`${t('common.edit')} ${label}`}
                        title={t('common.edit')}
                      >
                        <Pencil aria-hidden />
                      </Link>
                    </Button>
                  )}
                </div>
                {item.id && (
                  <VegetablePhotoButtons id={item.id} name={label} imageUrl={item.imageUrl} />
                )}
              </Card>
            )
          })}
        </CardGrid>
      )}
    </PageShell>
  )
}
