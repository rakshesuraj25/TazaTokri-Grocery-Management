import { useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import { ALL_MARKETS } from '../api'
import { useImportMandiPrices, useMandiComparison } from '../hooks'
import type { MandiFlag, MandiLine } from '../types'

const MAX_FILE_BYTES = 3_000_000

const FLAG_BADGE: Record<MandiFlag, 'destructive' | 'warning' | 'success' | 'outline'> = {
  BELOW_MANDI: 'destructive',
  HIGH: 'warning',
  OK: 'success',
  NO_OUR_PRICE: 'outline',
  NOT_PER_KG: 'outline',
}

/**
 * Phase 5.6, owner: load a mandi price file (Agmarknet or data.gov.in, saved as CSV) and see our price per kg
 * next to the mandi's. Information only: nothing on this page changes a price.
 */
export default function MandiPricesPage() {
  const { t } = useTranslation()
  const [csv, setCsv] = useState('')
  const [date, setDate] = useState<string | null>(null)
  /** null = not chosen: the server compares with the shop's nearest mandi. */
  const [market, setMarket] = useState<string | null>(null)
  const query = useMandiComparison(date, market)
  const importPrices = useImportMandiPrices()
  const data = query.data

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_FILE_BYTES) {
      toast.error(t('mandi.tooBig'))
      return
    }
    void file.text().then(setCsv)
  }

  const onSave = () => {
    importPrices.mutate(csv, {
      onSuccess: (r) => {
        toast.success(
          t('mandi.saved', { saved: r.saved, updated: r.updated, from: fmtDate(r.from), to: fmtDate(r.to) }),
        )
        if (r.skippedLines.length > 0) {
          toast.warning(t('mandi.skipped', { count: r.skippedLines.length, lines: r.skippedLines.slice(0, 5).join(', ') }))
        }
        setCsv('')
        setDate(null)
      },
      onError: (err) => toast.error(toApiError(err).message),
    })
  }

  return (
    <PageShell>
      <PageHeader
        title={t('mandi.title')}
        subtitle={t('mandi.subtitle')}
        breadcrumbs={[{ label: t('staff.groups.buy') }, { label: t('mandi.title') }]}
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[22rem_minmax(0,1fr)]">
      <Card className="space-y-3 p-4" data-testid="mandi-load">
        <h2 className="text-base font-semibold">{t('mandi.loadTitle')}</h2>
        <p className="text-muted-foreground text-sm">{t('mandi.loadHint')}</p>
        <div className="flex flex-wrap items-center gap-2">
          <label className="border-input bg-background inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border px-4 text-sm font-medium">
            <Upload className="size-4" aria-hidden />
            {t('mandi.chooseFile')}
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onFile} data-testid="mandi-file" />
          </label>
        </div>
        <label htmlFor="mandi-csv" className="sr-only">
          {t('mandi.pasteLabel')}
        </label>
        <textarea
          id="mandi-csv"
          data-testid="mandi-csv"
          className="border-input bg-card w-full rounded-lg border p-3 font-mono text-xs leading-relaxed"
          rows={5}
          placeholder={t('mandi.pastePlaceholder')}
          value={csv}
          onChange={(e) => setCsv(e.target.value)}
        />
        <Button type="button" onClick={onSave} disabled={!csv.trim()} loading={importPrices.isPending} data-testid="mandi-save">
          {t('mandi.save')}
        </Button>
      </Card>

      {query.isLoading ? (
        <Card className="text-muted-foreground p-6 text-center text-sm">{t('mandi.loading')}</Card>
      ) : query.isError || !data ? (
        <ErrorState message={toApiError(query.error).message} onRetry={() => void query.refetch()} />
      ) : !data.date ? (
        <Card className="text-muted-foreground p-6 text-center text-sm" data-testid="mandi-empty">
          {t('mandi.empty')}
        </Card>
      ) : (
        <Card className="@container space-y-3 p-4" data-testid="mandi-compare">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={t('mandi.dateLabel')}
              value={data.date}
              onChange={(e) => setDate(e.target.value)}
              className="border-input bg-background h-11 rounded-full border px-3 text-sm"
              data-testid="mandi-date"
            >
              {data.dates.map((d) => (
                <option key={d} value={d}>
                  {fmtDate(d)}
                </option>
              ))}
            </select>
            <select
              aria-label={t('mandi.marketLabel')}
              value={data.market ?? ALL_MARKETS}
              onChange={(e) => setMarket(e.target.value)}
              className="border-input bg-background h-11 max-w-full rounded-full border px-3 text-sm"
              data-testid="mandi-market"
            >
              {data.markets.includes(data.nearestMarket) && (
                <option value={data.nearestMarket}>
                  {t('mandi.nearestMarket', { name: data.nearestMarket })}
                </option>
              )}
              <option value={ALL_MARKETS}>
                {t('mandi.allMarkets', { count: data.markets.length })}
              </option>
              {data.markets
                .filter((m) => m !== data.nearestMarket)
                .map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
            </select>
          </div>
          {data.missingMarket && (
            <p
              role="status"
              className="text-warning text-sm font-medium break-words"
              data-testid="mandi-missing-market"
            >
              {t('mandi.missingMarket', {
                name: data.missingMarket,
                shown: data.market ?? t('mandi.averageOfAll'),
              })}
            </p>
          )}
          <p className="text-muted-foreground text-xs">{t('mandi.howItWorks')}</p>

          {data.lines.length === 0 ? (
            <p className="text-muted-foreground text-sm">{t('mandi.noMatches')}</p>
          ) : (
            <ul className="grid grid-cols-1 gap-x-10 @4xl:grid-cols-2">
              {data.lines.map((l) => (
                <MandiRow key={l.commodity} line={l} />
              ))}
            </ul>
          )}

          {data.unmatched.length > 0 && (
            <p className="text-muted-foreground text-xs break-words" data-testid="mandi-unmatched">
              {t('mandi.unmatched', { names: data.unmatched.join(', ') })}
            </p>
          )}
        </Card>
      )}
      </div>
    </PageShell>
  )
}

function MandiRow({ line }: { line: MandiLine }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const range =
    line.mandiMinPerKg && line.mandiMaxPerKg
      ? t('mandi.range', { min: formatPrice(line.mandiMinPerKg), max: formatPrice(line.mandiMaxPerKg) })
      : ''

  return (
    <li
      className="border-border/70 flex min-w-0 flex-col gap-1 border-b py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
      data-testid={`mandi-${line.vegetableId}`}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <VegetableImage nameEn={line.nameEn} size="xs" />
        <div className="min-w-0">
          <p className="font-medium break-words">
            {name(line)} <span className="text-muted-foreground text-xs">({line.commodity})</span>
          </p>
          <p className="text-muted-foreground text-xs">
            {t('mandi.mandiPrice', { price: formatPrice(line.mandiModalPerKg) })}
            {range && ` · ${range}`}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm">
        {line.ourPrice && line.flag !== 'NOT_PER_KG' && (
          <span>{t('mandi.ourPrice', { price: formatPrice(line.ourPrice) })}</span>
        )}
        <Badge variant={FLAG_BADGE[line.flag]} data-testid={`mandi-flag-${line.vegetableId}`}>
          {line.ourVsMandiPercent !== null
            ? t(`mandi.flag.${line.flag}`, { pct: Math.abs(line.ourVsMandiPercent) })
            : t(`mandi.flag.${line.flag}`)}
        </Badge>
      </div>
    </li>
  )
}
