import { useMemo } from 'react'
import { IndianRupee, PackagePlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { useAuthStore } from '@/features/auth/store'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { toApiError } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PriceEntry } from '../components/PriceEntry'
import { StockEntry } from '../components/StockEntry'
import type { EntryKind } from '../reader'

const TABS = [
  { kind: 'prices', icon: IndianRupee },
  { kind: 'stock', icon: PackagePlus },
] as const

/**
 * The easy way to set prices and to add what came: say it, type it, tap it, or let the AI fill it in. Everything lands
 * on one list, and only "Save" on that list changes something. Prices are for the owner; staff add stock.
 */
export default function QuickEntryPage() {
  const { t } = useTranslation()
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER') ?? false)
  const [params, setParams] = useSearchParams()
  const kind: EntryKind = isOwner && params.get('for') !== 'stock' ? 'prices' : 'stock'
  const catalog = useStaffCatalog()
  const vegetables = useMemo(() => catalog.data ?? [], [catalog.data])
  const wanted = params.get('only')
  const only = useMemo(() => {
    const ids = (wanted ?? '').split(',').map(Number).filter(Boolean)
    return ids.length > 0 ? new Set(ids) : null
  }, [wanted])
  const title = t(isOwner ? 'quickEntry.title' : 'quickEntry.titleStaff')
  const show = (next: EntryKind) => setParams({ for: next }, { replace: true })

  return (
    <PageShell>
      <PageHeader
        title={title}
        subtitle={t(`quickEntry.${kind}.subtitle`)}
        breadcrumbs={[{ label: title }]}
        tabs={
          isOwner && (
            <div
              role="radiogroup"
              aria-label={title}
              className="border-border bg-card grid grid-cols-2 rounded-xl border p-1 sm:inline-grid"
            >
              {TABS.map((tab) => (
                <button
                  key={tab.kind}
                  type="button"
                  role="radio"
                  aria-checked={tab.kind === kind}
                  onClick={() => show(tab.kind)}
                  data-testid={`entry-tab-${tab.kind}`}
                  className={cn(
                    'flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm leading-tight font-bold transition-colors',
                    tab.kind === kind
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-secondary',
                  )}
                >
                  <tab.icon className="size-4.5 shrink-0" aria-hidden />
                  {t(`quickEntry.${tab.kind}.tab`)}
                </button>
              ))}
            </div>
          )
        }
      />
      {catalog.isLoading ? (
        <ListSkeleton rows={6} />
      ) : catalog.isError ? (
        <ErrorState
          message={toApiError(catalog.error).message}
          onRetry={() => void catalog.refetch()}
        />
      ) : kind === 'prices' ? (
        <PriceEntry vegetables={vegetables} only={only} onShowAll={() => show('prices')} />
      ) : (
        <StockEntry vegetables={vegetables} isOwner={isOwner} />
      )}
    </PageShell>
  )
}
