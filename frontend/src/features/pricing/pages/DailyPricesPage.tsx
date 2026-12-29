import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Download, MapPin, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { AiSpark } from '@/components/AiMark'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { SELECT_CLASS } from '@/components/formStyles'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { VegetableImage } from '@/components/VegetableImage'
import { assistantErrorText } from '@/features/assistant/errorText'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/dates'
import { dockBottom } from '@/lib/dock'
import { translateUnit } from '@/lib/i18nFormatters'
import { dec, formatPrice, isValidDecimal, toApiMoney } from '@/lib/money'
import { cityText } from '../cityText'
import {
  dailyPricesApi,
  useApplyDailyPrices,
  useDailyPrices,
  useDailyPricesAction,
  type DailyPriceLine,
  type DailyPrices,
  type DailyPriceSettings,
} from '../dailyPrices'

/**
 * Owner: a selling price for every vegetable, every day, from the wholesale price in the chosen city or what we
 * really paid. The AI may adjust it a little. Nothing changes until the owner ticks prices and applies them.
 */
export default function DailyPricesPage() {
  const { t } = useTranslation()
  const query = useDailyPrices()
  const data = query.data
  const fetchMarket = useDailyPricesAction(dailyPricesApi.fetchMarket)
  const askAi = useDailyPricesAction(dailyPricesApi.askAi)

  return (
    <PageShell>
      <PageHeader
        title={t('dailyPrices.title')}
        subtitle={t('dailyPrices.subtitle')}
        breadcrumbs={[
          { label: t('nav.pricing'), to: '/staff/pricing' },
          { label: t('dailyPrices.title') },
        ]}
        actions={
          data && (
            <>
              {data.canFetch ? (
                <Button
                  variant="outline"
                  loading={fetchMarket.isPending}
                  onClick={() =>
                    fetchMarket.mutate(undefined, {
                      onSuccess: () => toast.success(t('dailyPrices.fetched')),
                      onError: (err) => toast.error(toApiError(err).message),
                    })
                  }
                >
                  <Download aria-hidden />
                  {t('dailyPrices.fetch')}
                </Button>
              ) : (
                <Button variant="outline" asChild>
                  <Link to="/staff/mandi-prices">
                    <Upload aria-hidden />
                    {t('dailyPrices.loadFile')}
                  </Link>
                </Button>
              )}
              {data.aiOn && data.lines.length > 0 && (
                <Button
                  loading={askAi.isPending}
                  data-testid="daily-ask-ai"
                  onClick={() =>
                    askAi.mutate(undefined, {
                      onError: (err) => toast.error(assistantErrorText(t, err)),
                    })
                  }
                >
                  <AiSpark />
                  {t('dailyPrices.askAi')}
                </Button>
              )}
            </>
          )
        }
      />

      {query.isLoading ? (
        <ListSkeleton rows={6} />
      ) : query.isError || !data ? (
        <ErrorState
          message={toApiError(query.error).message}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[20rem_minmax(0,1fr)]">
          <SettingsPanel key={JSON.stringify(data.settings)} data={data} />
          {data.lines.length === 0 ? (
            <EmptyState
              title={t('dailyPrices.emptyTitle')}
              description={t('dailyPrices.emptyDesc')}
            />
          ) : (
            <Suggestions
              key={`${data.aiAt}|${JSON.stringify(data.settings)}|${data.marketDate}`}
              data={data}
            />
          )}
        </div>
      )}
    </PageShell>
  )
}

function SettingsPanel({ data }: { data: DailyPrices }) {
  const { t } = useTranslation()
  const [city, setCity] = useState(data.settings.city)
  const [margin, setMargin] = useState(dec(data.settings.marginPercent).toString())
  const [extra, setExtra] = useState(dec(data.settings.extraPerKg).toString())
  const save = useDailyPricesAction<DailyPriceSettings>(dailyPricesApi.saveSettings)
  const cities = data.cities.includes(city) ? data.cities : [city, ...data.cities]
  const marginOk = isValidDecimal(margin, 2) && dec(margin).gte(0) && dec(margin).lte(80)
  const extraOk = isValidDecimal(extra, 2) && dec(extra).gte(0) && dec(extra).lte(100)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!marginOk || !extraOk) return
    save.mutate(
      { city, marginPercent: margin, extraPerKg: extra },
      {
        onSuccess: () => toast.success(t('dailyPrices.settingsSaved')),
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <Panel title={t('dailyPrices.settings')} icon={<MapPin aria-hidden />}>
      <form
        noValidate
        onSubmit={onSubmit}
        className="grid grid-cols-1 gap-3 sm:grid-cols-3 xl:grid-cols-1"
      >
        <Field id="daily-city" label={t('dailyPrices.city')} hint={t('dailyPrices.cityHint')}>
          <select
            id="daily-city"
            className={SELECT_CLASS}
            value={city}
            onChange={(e) => setCity(e.target.value)}
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="daily-margin"
          label={t('dailyPrices.margin')}
          hint={t('dailyPrices.marginHint')}
          error={marginOk ? undefined : t('dailyPrices.marginError')}
        >
          <Input
            id="daily-margin"
            type="number"
            inputMode="decimal"
            value={margin}
            onChange={(e) => setMargin(e.target.value)}
          />
        </Field>
        <Field
          id="daily-extra"
          label={t('dailyPrices.extra')}
          hint={t('dailyPrices.extraHint')}
          error={extraOk ? undefined : t('dailyPrices.extraError')}
        >
          <Input
            id="daily-extra"
            type="number"
            inputMode="decimal"
            value={extra}
            onChange={(e) => setExtra(e.target.value)}
          />
        </Field>
        <Button
          type="submit"
          variant="secondary"
          loading={save.isPending}
          className="sm:col-span-3 sm:justify-self-start xl:col-span-1"
        >
          {t('dailyPrices.saveSettings')}
        </Button>
      </form>
    </Panel>
  )
}

function Suggestions({ data }: { data: DailyPrices }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const apply = useApplyDailyPrices()
  const [ticked, setTicked] = useState<Set<number>>(new Set())
  const [typed, setTyped] = useState<Record<number, string>>({})
  const [confirming, setConfirming] = useState(false)

  const priceOf = (l: DailyPriceLine) => typed[l.vegetableId] ?? dec(l.suggested).toString()
  const priceOk = (l: DailyPriceLine) => isValidDecimal(priceOf(l), 2) && dec(priceOf(l)).gt(0)
  const chosen = data.lines.filter((l) => ticked.has(l.vegetableId))
  // Large jumps are left for the owner to tick one by one.
  const easy = data.lines.filter((l) => !l.bigChange && l.changePercent !== 0)

  const toggle = (id: number) =>
    setTicked((now) => {
      const next = new Set(now)
      if (!next.delete(id)) next.add(id)
      return next
    })

  const onApply = () =>
    apply.mutate(
      chosen.map((l) => ({ vegetableId: l.vegetableId, price: toApiMoney(priceOf(l)) })),
      {
        onSuccess: (r) => {
          toast.success(t('dailyPrices.applied', { count: r.count }))
          setTicked(new Set())
          setTyped({})
          setConfirming(false)
        },
        onError: (err) => toast.error(toApiError(err).message),
      },
    )

  return (
    <div className="min-w-0 space-y-3">
      {data.marketOld && data.marketDate && (
        <p className="bg-turmeric-light text-turmeric-foreground flex items-start gap-2 rounded-lg p-3 text-sm font-medium">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          {t('dailyPrices.old', { date: fmtDate(data.marketDate) })}
        </p>
      )}
      <Panel
        className="@container"
        title={t('dailyPrices.listTitle', { count: data.lines.length })}
        description={[
          data.marketDate && t('dailyPrices.marketDate', { date: fmtDate(data.marketDate) }),
          data.aiAt ? t('dailyPrices.aiAt', { time: fmtTime(data.aiAt) }) : t('dailyPrices.noAi'),
        ]
          .filter(Boolean)
          .join(' · ')}
      >
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={easy.length === 0}
            onClick={() => setTicked(new Set(easy.map((l) => l.vegetableId)))}
          >
            {t('dailyPrices.tickSmall', { count: easy.length })}
          </Button>
          {ticked.size > 0 && (
            <Button variant="ghost" size="sm" onClick={() => setTicked(new Set())}>
              {t('dailyPrices.untick')}
            </Button>
          )}
        </div>
        <ul>
          {data.lines.map((l) => (
            <SuggestionRow
              key={l.vegetableId}
              line={l}
              city={data.settings.city}
              ticked={ticked.has(l.vegetableId)}
              onToggle={() => toggle(l.vegetableId)}
              price={priceOf(l)}
              valid={priceOk(l)}
              onPrice={(value) => setTyped((now) => ({ ...now, [l.vegetableId]: value }))}
            />
          ))}
        </ul>
        {data.noCost.length > 0 && (
          <p className="text-muted-foreground text-xs break-words" data-testid="daily-no-cost">
            {t('dailyPrices.noCost', { names: data.noCost.map(name).join(', ') })}
          </p>
        )}
        <p className="text-muted-foreground text-xs">{t('dailyPrices.howItWorks')}</p>
      </Panel>

      {chosen.length > 0 && (
        <div
          ref={dockBottom}
          className="bg-card sticky bottom-[calc(var(--tabbar,0px)+0.75rem)] z-10 flex items-center justify-between gap-3 rounded-xl border p-3 shadow-lg"
        >
          <span className="text-sm font-medium">
            {t('dailyPrices.chosen', { count: chosen.length })}
          </span>
          <Button
            disabled={!chosen.every(priceOk)}
            onClick={() => setConfirming(true)}
            data-testid="daily-apply"
          >
            {t('dailyPrices.apply')}
          </Button>
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('dailyPrices.confirmTitle', { count: chosen.length })}</DialogTitle>
            <DialogDescription>{t('dailyPrices.confirmDesc')}</DialogDescription>
          </DialogHeader>
          <ul className="max-h-72 overflow-y-auto text-sm">
            {chosen.map((l) => (
              <li
                key={l.vegetableId}
                className="border-border/70 flex justify-between gap-3 border-b py-1.5"
              >
                <span className="min-w-0 break-words">{name(l)}</span>
                <span className="money-num shrink-0">
                  {l.currentPrice != null && `${formatPrice(l.currentPrice)} → `}
                  <b>{priceOk(l) ? formatPrice(priceOf(l)) : '—'}</b>
                </span>
              </li>
            ))}
          </ul>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onApply} loading={apply.isPending} data-testid="daily-confirm">
              {t('dailyPrices.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function SuggestionRow({
  line,
  city,
  ticked,
  onToggle,
  price,
  valid,
  onPrice,
}: {
  line: DailyPriceLine
  city: string
  ticked: boolean
  onToggle: () => void
  price: string
  valid: boolean
  onPrice: (value: string) => void
}) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const label = name(line)
  const unit = translateUnit(line.unit, t)
  const cost = line.cost != null ? formatPrice(line.cost) : ''
  const change = line.changePercent

  return (
    <li
      className="border-border/70 flex flex-col gap-2 border-b py-3 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4"
      data-testid={`daily-${line.vegetableId}`}
    >
      <label className="flex min-w-0 cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          className="accent-primary mt-2 size-5 shrink-0"
          checked={ticked}
          onChange={onToggle}
          aria-label={t('dailyPrices.choose', { name: label })}
        />
        <VegetableImage nameEn={line.nameEn} size="xs" />
        <span className="min-w-0">
          <span className="block font-semibold break-words">{label}</span>
          <span className="text-muted-foreground block text-xs">
            {t(`dailyPrices.basis.${line.basis}`, { cost, unit, city })}
            {line.basis === 'CITY' &&
              line.allMarketsPerKg != null &&
              ` · ${t('dailyPrices.allMarkets', { price: formatPrice(line.allMarketsPerKg) })}`}
          </span>
          {line.citySells != null && (
            <span className="block text-xs font-medium">{cityText(line, t)}</span>
          )}
          {line.realWastagePercent != null && line.wastagePercent != null && (
            <span className="text-muted-foreground block text-xs">
              {t('dailyPrices.wastage', {
                used: Number(line.wastagePercent),
                real: Number(line.realWastagePercent),
              })}
            </span>
          )}
          <span className="mt-0.5 flex items-center gap-1 text-xs">
            {line.byAi && <AiSpark className="text-primary size-3.5" />}
            {t(`dailyPrices.reason.${line.reason}`)}
          </span>
        </span>
      </label>
      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 @xl:justify-end @xl:pl-0">
        <span className="text-muted-foreground money-num text-sm">
          {line.currentPrice != null ? formatPrice(line.currentPrice) : t('dailyPrices.noPrice')}
        </span>
        <ArrowRight className="text-muted-foreground size-4" aria-hidden />
        <span className="flex items-center gap-1 text-sm">
          ₹
          <Input
            type="number"
            inputMode="decimal"
            className="w-24"
            aria-label={t('pricing.newPriceFor', { name: label })}
            aria-invalid={!valid}
            value={price}
            onChange={(e) => onPrice(e.target.value)}
          />
          /{unit}
        </span>
        {change != null && change !== 0 && (
          <Badge variant={line.bigChange ? 'warning' : 'outline'}>
            {line.bigChange && <AlertTriangle className="size-3" aria-hidden />}
            {change > 0 ? '+' : '−'}
            {Math.abs(change)}%
          </Badge>
        )}
      </div>
    </li>
  )
}
