import { useTranslation } from 'react-i18next'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { LoadMore } from '@/components/LoadMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDateTime } from '@/lib/dates'
import { dec, formatQty } from '@/lib/money'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { useStockMovements } from '../hooks'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'

interface StockMovementsSheetProps {
  vegetable: StaffCatalogItem | null
  onClose: () => void
}

/** Append-only stock ledger viewer (newest first). */
export function StockMovementsSheet({ vegetable, onClose }: StockMovementsSheetProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()

  const movements = useStockMovements(vegetable?.id)
  const list = movements.data?.pages.flat() ?? []

  return (
    <Sheet
      open={Boolean(vegetable)}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <SheetContent side="right">
        {vegetable && (
          <>
            <SheetHeader>
              <SheetTitle>
                {t('staff.stock.movements')} — {name(vegetable)}
              </SheetTitle>
              <p className="text-muted-foreground text-xs">
                {t('staff.stock.currentStock')}: {formatQty(vegetable.stock)}{' '}
                {t(`units.${vegetable.baseUnit}`, { defaultValue: vegetable.baseUnit })}
              </p>
            </SheetHeader>

            {movements.isLoading ? (
              <div className="space-y-2 pt-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton h-16" />
                ))}
              </div>
            ) : movements.isError && list.length === 0 ? (
              <ErrorState onRetry={() => void movements.refetch()} />
            ) : list.length === 0 ? (
              <EmptyState title={t('staff.stock.noMovements')} />
            ) : (
              <div className="space-y-3 pt-2">
                <ul className="divide-border divide-y rounded-xl border">
                  {list.map((m) => {
                    const positive = dec(m.quantity).gt(0)
                    return (
                      <li key={String(m.id)} className="flex items-start justify-between gap-2 p-3">
                        <div className="space-y-0.5">
                          <Badge variant={positive ? 'secondary' : 'outline'}>
                            {t(`staff.stock.movementTypes.${m.type}`, { defaultValue: m.type })}
                          </Badge>
                          {m.note && <p className="text-xs font-medium">{m.note}</p>}
                          <p className="text-muted-foreground text-xs">
                            {fmtDateTime(m.createdAt)}
                          </p>
                        </div>
                        <span
                          className={`font-display text-sm font-extrabold ${
                            positive ? 'text-primary' : 'text-tomato'
                          }`}
                        >
                          {positive ? '+' : ''}
                          {formatQtyWithUnit(m.quantity, vegetable.baseUnit, t)}
                        </span>
                      </li>
                    )
                  })}
                </ul>

                <LoadMore
                  shown={list.length}
                  hasMore={movements.hasNextPage}
                  loading={movements.isFetchingNextPage}
                  failed={movements.isFetchNextPageError}
                  onMore={() => void movements.fetchNextPage()}
                />
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
