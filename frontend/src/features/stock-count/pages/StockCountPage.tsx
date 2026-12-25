import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, ClipboardCheck, Scale, X } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { VegetableImage } from '@/components/VegetableImage'
import { useAuthStore } from '@/features/auth/store'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/dates'
import { formatQtyWithUnit, translateUnit } from '@/lib/i18nFormatters'
import { dec, formatMoney, isValidDecimal, toApiQty } from '@/lib/money'
import {
  useCountList,
  useCountStock,
  useDecideCount,
  useWaitingCounts,
  type CountItem,
  type WaitingCount,
} from '../api'

/** Ten vegetables a day, counted on the shelf. The app's own number is shown only afterwards. */
export default function StockCountPage() {
  const { t } = useTranslation()
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER') ?? false)
  const list = useCountList()
  const done = list.data?.filter((i) => i.count).length ?? 0

  return (
    <PageShell>
      <PageHeader
        title={t('nav.stockCount')}
        breadcrumbs={[{ label: t('staff.groups.products') }, { label: t('nav.stockCount') }]}
      />
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Panel
          title={t('stockCount.todayTitle')}
          description={t('stockCount.todayHint')}
          icon={<ClipboardCheck className="text-primary" aria-hidden />}
          action={
            list.data && list.data.length > 0 ? (
              <Badge variant={done === list.data.length ? 'success' : 'outline'}>
                {t('stockCount.progress', { done, total: list.data.length })}
              </Badge>
            ) : undefined
          }
        >
          {list.isPending ? (
            <ListSkeleton rows={6} />
          ) : list.isError ? (
            <ErrorState onRetry={() => void list.refetch()} />
          ) : list.data.length === 0 ? (
            <EmptyState compact title={t('stockCount.nothing')} />
          ) : (
            <ul className="divide-border/70 divide-y">
              {list.data.map((item) => (
                <CountRow key={item.vegetableId} item={item} />
              ))}
            </ul>
          )}
        </Panel>
        {isOwner && <WaitingPanel />}
      </div>
    </PageShell>
  )
}

function CountRow({ item }: { item: CountItem }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const count = useCountStock()
  const [value, setValue] = useState('')
  const [again, setAgain] = useState(false)
  const label = name(item)
  const result = again ? null : item.count
  const valid = isValidDecimal(value, 3) && dec(value).gte(0)

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    count.mutate(
      { vegetableId: item.vegetableId, counted: toApiQty(value) },
      {
        onSuccess: () => {
          setValue('')
          setAgain(false)
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <li
      className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3"
      data-testid={`count-${item.vegetableId}`}
    >
      <VegetableImage nameEn={item.nameEn} alt="" size="sm" />
      <div className="min-w-0 flex-1 basis-36">
        <p className="leading-snug font-semibold break-words">{label}</p>
        <p className="text-muted-foreground text-xs">
          {t(`stockCount.reason.${item.reason}`)}
          {item.lastCountedOn &&
            !item.count &&
            ` · ${t('stockCount.last', { date: fmtDate(item.lastCountedOn) })}`}
        </p>
      </div>
      {result ? (
        <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between">
          <div className="min-w-0 text-sm max-sm:basis-full sm:text-right">
            <p className="font-semibold">
              {t('stockCount.counted', {
                qty: formatQtyWithUnit(result.countedQuantity, item.unit, t),
              })}
            </p>
            <p className="text-muted-foreground text-xs">
              {t('stockCount.appHad', { qty: formatQtyWithUnit(result.appQuantity, item.unit, t) })}
            </p>
          </div>
          <Badge variant={result.status === 'WAITING' ? 'warning' : 'success'}>
            {t(`stockCount.status.${result.status}`)}
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            className="pointer-coarse:h-11"
            onClick={() => setAgain(true)}
          >
            {t('stockCount.again')}
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex items-center gap-2 max-sm:w-full">
          <Input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={t('stockCount.countFor', { name: label })}
            className="money-num w-28 text-right max-sm:flex-1"
          />
          <span className="text-muted-foreground w-12 text-sm">{translateUnit(item.unit, t)}</span>
          <Button type="submit" disabled={!valid} loading={count.isPending}>
            <Check aria-hidden />
            {t('common.save')}
          </Button>
        </form>
      )}
    </li>
  )
}

/** Differences found by staff. The stock changes only when the owner accepts. */
function WaitingPanel() {
  const { t } = useTranslation()
  const waiting = useWaitingCounts(true)

  return (
    <Panel
      title={t('stockCount.waitingTitle')}
      description={t('stockCount.waitingHint')}
      icon={<Scale className="text-primary" aria-hidden />}
      data-testid="waiting-counts"
    >
      {waiting.isPending ? (
        <ListSkeleton rows={2} />
      ) : waiting.isError ? (
        <ErrorState onRetry={() => void waiting.refetch()} />
      ) : waiting.data.length === 0 ? (
        <EmptyState compact title={t('stockCount.noneWaiting')} />
      ) : (
        <ul className="divide-border/70 divide-y">
          {waiting.data.map((c) => (
            <WaitingRow key={c.id} count={c} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function WaitingRow({ count }: { count: WaitingCount }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const decide = useDecideCount()
  const less = dec(count.difference).lt(0)
  const answer = (accept: boolean) =>
    decide.mutate(
      { id: count.id, accept },
      {
        onSuccess: () => accept && toast.success(t('stockCount.accepted')),
        onError: (err) => toast.error(toApiError(err).message),
      },
    )

  return (
    <li className="space-y-2 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold break-words">{name(count)}</p>
          <p className="text-muted-foreground text-xs">
            {t('stockCount.counted', {
              qty: formatQtyWithUnit(count.countedQuantity, count.unit, t),
            })}
            {' · '}
            {t('stockCount.appHad', { qty: formatQtyWithUnit(count.appQuantity, count.unit, t) })}
          </p>
          <p className="text-muted-foreground text-xs">
            {[count.countedBy, fmtTime(count.countedAt)].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`font-bold ${less ? 'text-tomato' : 'text-primary'}`}>
            {less ? '−' : '+'}
            {formatQtyWithUnit(dec(count.difference).abs().toString(), count.unit, t)}
          </p>
          {count.value != null && (
            <p className="text-muted-foreground money-num text-xs">
              {formatMoney(dec(count.value).abs())}
            </p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button className="flex-1" loading={decide.isPending} onClick={() => answer(true)}>
          <Check aria-hidden />
          {t('stockCount.accept')}
        </Button>
        <Button
          variant="outline"
          className="flex-1"
          disabled={decide.isPending}
          onClick={() => answer(false)}
        >
          <X aria-hidden />
          {t('stockCount.reject')}
        </Button>
      </div>
    </li>
  )
}
