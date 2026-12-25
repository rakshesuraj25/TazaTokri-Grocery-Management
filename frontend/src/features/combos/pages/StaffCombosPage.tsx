import { useState } from 'react'
import { Package, PackagePlus, Pencil, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { CardGrid, PageShell } from '@/components/layout/PageShell'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { StatusBadge } from '@/components/StatusBadge'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { VegetableImage } from '@/components/VegetableImage'
import { ProductsTabs } from '@/features/catalog/components/ProductsTabs'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { dec, formatMoney } from '@/lib/money'
import { BoughtTogetherIdeas } from '../components/BoughtTogetherIdeas'
import { ComboFormDialog } from '../components/ComboFormDialog'
import {
  useSeedDefaultCombos,
  useStaffCombos,
  useToggleComboActive,
  useToggleComboAvailable,
} from '../hooks'
import type { ComboDto } from '../types'

export default function StaffCombosPage() {
  const { t } = useTranslation()
  const combos = useStaffCombos()
  const seedDefaults = useSeedDefaultCombos()
  /** The combo being changed, 'new' for a new one, null when the form is closed. */
  const [editing, setEditing] = useState<ComboDto | 'new' | null>(null)
  const list = combos.data ?? []

  const loadStarters = () =>
    seedDefaults.mutate(undefined, {
      onSuccess: () => toast.success(t('combos.starterSeeded')),
      onError: (err) => toast.error(toApiError(err).message),
    })

  return (
    <PageShell>
      <PageHeader
        title={t('combos.staffTitle')}
        count={combos.data?.length}
        breadcrumbs={[
          { label: t('staff.groups.products'), to: '/staff/catalog' },
          { label: t('combos.staffTitle') },
        ]}
        tabs={<ProductsTabs />}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              loading={seedDefaults.isPending}
              onClick={loadStarters}
            >
              <PackagePlus aria-hidden />
              {t('combos.loadStarters')}
            </Button>
            <Button type="button" onClick={() => setEditing('new')}>
              <Plus aria-hidden />
              {t('combos.createCombo')}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]">
        {combos.isPending ? (
          <CardGrid min="21rem">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-44 rounded-xl" />
            ))}
          </CardGrid>
        ) : combos.isError ? (
          <ErrorState onRetry={() => void combos.refetch()} />
        ) : list.length === 0 ? (
          <EmptyState
            icon={<Package className="size-7" aria-hidden />}
            title={t('combos.emptyStaff')}
            description={t('combos.emptyStaffHint')}
            actionLabel={t('combos.loadStarters')}
            onAction={loadStarters}
          />
        ) : (
          <CardGrid min="21rem">
            {list.map((combo) => (
              <ComboCard key={String(combo.id)} combo={combo} onEdit={() => setEditing(combo)} />
            ))}
          </CardGrid>
        )}
        <BoughtTogetherIdeas />
      </div>

      {editing && (
        <ComboFormDialog
          combo={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </PageShell>
  )
}

function ComboCard({ combo, onEdit }: { combo: ComboDto; onEdit: () => void }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const toggleAvail = useToggleComboAvailable()
  const toggleActive = useToggleComboActive()
  const label = name(combo)
  const onError = (err: unknown) => toast.error(toApiError(err).message)

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 className="line-clamp-2 text-base font-bold break-words">{label}</h2>
          <div className="flex flex-wrap gap-1">
            <StatusBadge kind="stock" status={combo.inStock ? 'IN_STOCK' : 'OUT_OF_STOCK'} />
            {!combo.active && <Badge variant="outline">{t('staff.combos.disabledBadge')}</Badge>}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <MoneyDisplay
            value={combo.sellingPrice}
            className="font-display text-primary text-xl font-extrabold"
          />
          {combo.regularCombinedPrice !== null && (
            <p className="text-muted-foreground text-xs">
              {t('combos.separately', { amount: formatMoney(combo.regularCombinedPrice) })}
            </p>
          )}
          {dec(combo.savingsAmount).gt(0) && (
            <p className="text-primary text-xs font-semibold">
              {t('combos.saveBadge', { amount: formatMoney(combo.savingsAmount) })}
            </p>
          )}
        </div>
      </div>

      {combo.descriptionEn && (
        <p className="text-muted-foreground text-sm">{combo.descriptionEn}</p>
      )}

      <ul className="flex flex-1 flex-wrap content-start gap-1.5">
        {combo.items.map((item) => (
          <li
            key={String(item.vegetableId)}
            className="bg-secondary/60 inline-flex max-w-full items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-xs"
          >
            <VegetableImage
              nameEn={item.nameEn}
              imageUrl={item.imageUrl}
              size="xs"
              className="!size-6 !rounded-full"
            />
            <span className="min-w-0 break-words">
              {name(item)} · {translatePackLabel(item.unitLabel, t)}
            </span>
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={combo.available}
            onCheckedChange={(value) => toggleAvail.mutate({ id: combo.id, value }, { onError })}
            aria-label={`${label}: ${t('staff.catalog.availableToggle')}`}
          />
          {t('staff.catalog.availableToggle')}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <Switch
            checked={combo.active}
            onCheckedChange={(value) => toggleActive.mutate({ id: combo.id, value }, { onError })}
            aria-label={`${label}: ${t('staff.catalog.activeToggle')}`}
          />
          {t('staff.catalog.activeToggle')}
        </label>
        <Button
          type="button"
          variant="outline"
          size="icon"
          onClick={onEdit}
          aria-label={`${t('common.edit')} ${label}`}
          title={t('common.edit')}
        >
          <Pencil aria-hidden />
        </Button>
      </div>
    </Card>
  )
}
