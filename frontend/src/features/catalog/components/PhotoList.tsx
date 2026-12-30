import { useState, type ReactNode } from 'react'
import { Camera, ImageIcon, Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { EmptyState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, StickyBar } from '@/components/layout/PageShell'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useVegetableName, type LocalizedNames } from '@/hooks/useVegetableName'
import { fmtDayMonth } from '@/lib/dates'
import { isPhotoOfToday, ownPhotoTakenAt } from '@/lib/ownPhoto'

export interface PhotoRow {
  key: string
  names: LocalizedNames
  imageUrl?: string | null
  /** False when a drawing stands in for the photo. */
  hasPhoto: boolean
  picture: ReactNode
  buttons?: ReactNode
  editTo?: string
}

/** Photos of vegetables or dishes, with the buttons that change them. */
export function PhotoList({ rows }: { rows: PhotoRow[] }) {
  const { t } = useTranslation()
  const { name, subtitle } = useVegetableName()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'today' | 'photo' | 'none'>('all')

  const isIn = {
    all: () => true,
    today: (row: PhotoRow) => isPhotoOfToday(row.imageUrl),
    photo: (row: PhotoRow) => row.hasPhoto,
    none: (row: PhotoRow) => !row.hasPhoto,
  }
  const q = search.trim().toLowerCase()
  const shown = rows.filter(
    (row) =>
      isIn[filter](row) &&
      (!q ||
        [row.names.nameEn, row.names.nameMr, row.names.nameHi].some((text) =>
          text?.toLowerCase().includes(q),
        )),
  )
  const chip = (value: keyof typeof isIn, label: string) => ({
    value,
    label,
    count: rows.filter(isIn[value]).length,
  })

  return (
    <>
      <StickyBar
        search={
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder={t('staff.catalog.photo.search')}
          />
        }
      >
        <FilterChips
          label={t('staff.catalog.imagesTitle')}
          value={filter}
          onChange={setFilter}
          options={[
            chip('all', t('common.all')),
            chip('today', t('staff.catalog.photo.today')),
            chip('photo', t('staff.catalog.photoStatusPhoto')),
            chip('none', t('staff.catalog.photoStatusIllustration')),
          ]}
        />
      </StickyBar>

      {shown.length === 0 ? (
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
          {shown.map((row) => {
            const label = name(row.names)
            const otherName = subtitle(row.names)
            const taken = ownPhotoTakenAt(row.imageUrl)
            const Icon = row.hasPhoto ? Camera : ImageIcon
            return (
              <Card key={row.key} className="flex flex-col gap-2 p-2.5">
                {row.picture}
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
                    variant={row.hasPhoto ? 'success' : 'warning'}
                    className="min-w-0 whitespace-normal"
                  >
                    <Icon className="size-3" aria-hidden />
                    {isPhotoOfToday(row.imageUrl)
                      ? t('staff.catalog.photo.today')
                      : taken
                        ? t('staff.catalog.photo.own', { date: fmtDayMonth(taken) })
                        : t(
                            row.hasPhoto
                              ? 'staff.catalog.photoStatusPhoto'
                              : 'staff.catalog.photoStatusIllustration',
                          )}
                  </Badge>
                  {row.editTo && (
                    <Button asChild variant="ghost" size="icon" className="shrink-0">
                      <Link
                        to={row.editTo}
                        aria-label={`${t('common.edit')} ${label}`}
                        title={t('common.edit')}
                      >
                        <Pencil aria-hidden />
                      </Link>
                    </Button>
                  )}
                </div>
                {row.buttons}
              </Card>
            )
          })}
        </CardGrid>
      )}
    </>
  )
}
