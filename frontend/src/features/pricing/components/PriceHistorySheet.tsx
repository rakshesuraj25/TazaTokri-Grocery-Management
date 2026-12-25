import { useTranslation } from 'react-i18next'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Badge } from '@/components/ui/badge'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDateTime } from '@/lib/dates'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { usePriceHistory } from '../hooks'

interface PriceHistorySheetProps {
  vegetable: StaffCatalogItem | null
  onClose: () => void
}

/** Every price a vegetable has had, newest first; older ones load as you scroll. */
export function PriceHistorySheet({ vegetable, onClose }: PriceHistorySheetProps) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const history = usePriceHistory(vegetable?.id)
  const list = history.data?.pages.flat() ?? []

  return (
    <Sheet open={Boolean(vegetable)} onOpenChange={(open) => !open && onClose()}>
      <SheetContent side="right">
        {vegetable && (
          <>
            <SheetHeader>
              <SheetTitle>
                {t('staff.pricing.priceHistory')} — {name(vegetable)}
              </SheetTitle>
            </SheetHeader>

            {history.isLoading ? (
              <div className="space-y-2 pt-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton h-14" />
                ))}
              </div>
            ) : history.isError && list.length === 0 ? (
              <ErrorState onRetry={() => void history.refetch()} />
            ) : list.length === 0 ? (
              <EmptyState title={t('common.noData')} />
            ) : (
              <div className="space-y-3 pt-2">
                <ul className="divide-border divide-y rounded-xl border">
                  {list.map((row, idx) => (
                    <li
                      key={`${row.createdAt}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <Badge variant="outline">
                          {t(`pricing.source.${row.source}`, { defaultValue: row.source })}
                        </Badge>
                        {row.note && <p className="text-xs break-words">{row.note}</p>}
                        <p className="text-muted-foreground text-xs">
                          {fmtDateTime(row.createdAt)}
                        </p>
                      </div>
                      <MoneyDisplay
                        value={row.pricePerUnit}
                        className="font-display text-primary shrink-0 text-base font-extrabold"
                      />
                    </li>
                  ))}
                </ul>

                <LoadMore
                  shown={list.length}
                  hasMore={history.hasNextPage}
                  loading={history.isFetchingNextPage}
                  failed={history.isFetchNextPageError}
                  onMore={() => void history.fetchNextPage()}
                />
              </div>
            )}
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
