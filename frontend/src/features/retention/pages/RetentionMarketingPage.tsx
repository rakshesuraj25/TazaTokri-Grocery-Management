import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Award,
  Megaphone,
  Plus,
  Repeat,
  Search,
  Tag,
  UserCheck,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { QuietRegularsCard } from '../components/QuietRegularsCard'
import { Stat } from '@/components/Stat'
import { toApiError } from '@/lib/api'
import { addDaysIST, fmtDate, todayIST } from '@/lib/dates'
import { formatMoney } from '@/lib/money'
import {
  useCreatePromo,
  useOwnerPromos,
  useRetentionInsights,
  useTogglePromo,
  useUpdatePromo,
  type CustomerSegment,
  type PromoDiscountType,
  type PromoOffer,
} from '../api'

type DatePreset = 'TODAY' | 'LAST_7' | 'LAST_30' | 'THIS_MONTH' | 'CUSTOM'

export default function RetentionMarketingPage() {
  const { t } = useTranslation()
  const today = useMemo(() => todayIST(), [])
  const [preset, setPreset] = useState<DatePreset>('LAST_30')
  const [fromDate, setFromDate] = useState(() => addDaysIST(today, -29))
  const [toDate, setToDate] = useState(() => today)
  const [segment, setSegment] = useState<CustomerSegment | 'ALL'>('ALL')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'spend' | 'orders' | 'recent'>('spend')
  const [page, setPage] = useState(0)

  const insightsQuery = useRetentionInsights({
    from: fromDate,
    to: toDate,
    segment: segment === 'ALL' ? undefined : segment,
    search,
    sortBy,
    page,
    size: 15,
  })
  const promosQuery = useOwnerPromos()
  const createPromo = useCreatePromo()
  const updatePromo = useUpdatePromo()
  const togglePromo = useTogglePromo()

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<PromoOffer | null>(null)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [description, setDescription] = useState('')
  const [discountType, setDiscountType] = useState<PromoDiscountType>('PERCENTAGE')
  const [discountValue, setDiscountValue] = useState('10')
  const [minOrderAmount, setMinOrderAmount] = useState('150')
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('50')
  const [startsAt, setStartsAt] = useState(`${today}T00:00`)
  const [expiresAt, setExpiresAt] = useState(`${addDaysIST(today, 14)}T23:59`)
  const [maxTotalUses, setMaxTotalUses] = useState('')
  const [maxUsesPerCustomer, setMaxUsesPerCustomer] = useState('1')
  const [enabled, setEnabled] = useState(true)
  const [formError, setFormError] = useState<string | null>(null)

  const segmentLabel = (seg: CustomerSegment | 'ALL') => {
    switch (seg) {
      case 'ALL':
        return t('retention.segAll')
      case 'HIGH_VALUE':
        return t('retention.segHighValue')
      case 'REPEAT':
        return t('retention.segRepeat')
      case 'NEW':
        return t('retention.segNew')
      case 'INACTIVE':
        return t('retention.segInactive')
      case 'ACTIVE':
        return t('retention.segActive')
    }
  }

  const handlePreset = (next: DatePreset) => {
    setPreset(next)
    setPage(0)
    if (next === 'TODAY') {
      setFromDate(today)
      setToDate(today)
    } else if (next === 'LAST_7') {
      setFromDate(addDaysIST(today, -6))
      setToDate(today)
    } else if (next === 'LAST_30') {
      setFromDate(addDaysIST(today, -29))
      setToDate(today)
    } else if (next === 'THIS_MONTH') {
      setFromDate(`${today.slice(0, 7)}-01`)
      setToDate(today)
    }
  }

  const openCreate = () => {
    setEditing(null)
    setName('')
    setCode('')
    setDescription('')
    setDiscountType('PERCENTAGE')
    setDiscountValue('10')
    setMinOrderAmount('150')
    setMaxDiscountAmount('50')
    setStartsAt(`${today}T00:00`)
    setExpiresAt(`${addDaysIST(today, 14)}T23:59`)
    setMaxTotalUses('')
    setMaxUsesPerCustomer('1')
    setEnabled(true)
    setFormError(null)
    setDialogOpen(true)
  }

  const openEdit = (offer: PromoOffer) => {
    setEditing(offer)
    setName(offer.name)
    setCode(offer.code)
    setDescription(offer.description ?? '')
    setDiscountType(offer.discountType)
    setDiscountValue(String(offer.discountValue))
    setMinOrderAmount(String(offer.minOrderAmount))
    setMaxDiscountAmount(offer.maxDiscountAmount !== null ? String(offer.maxDiscountAmount) : '')
    setStartsAt(offer.startsAt.slice(0, 16))
    setExpiresAt(offer.expiresAt.slice(0, 16))
    setMaxTotalUses(offer.maxTotalUses !== null ? String(offer.maxTotalUses) : '')
    setMaxUsesPerCustomer(String(offer.maxUsesPerCustomer))
    setEnabled(offer.enabled)
    setFormError(null)
    setDialogOpen(true)
  }

  const handleSaveOffer = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    const val = Number(discountValue)
    const minOrd = Number(minOrderAmount || 0)
    const maxDisc =
      discountType === 'PERCENTAGE' && maxDiscountAmount.trim() !== ''
        ? Number(maxDiscountAmount)
        : null
    const totalUses = maxTotalUses.trim() === '' ? null : Number(maxTotalUses)
    const perCust = Number(maxUsesPerCustomer || 1)

    if (!name.trim() || !code.trim()) {
      setFormError(t('retention.errRequired'))
      return
    }
    if (!Number.isFinite(val) || val <= 0) {
      setFormError(t('retention.errValue'))
      return
    }
    if (discountType === 'PERCENTAGE' && val > 100) {
      setFormError(t('retention.errPctMax'))
      return
    }

    const payload = {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      description: description.trim() || undefined,
      discountType,
      discountValue: val,
      minOrderAmount: minOrd,
      maxDiscountAmount: maxDisc,
      startsAt: startsAt.length === 16 ? `${startsAt}:00` : startsAt,
      expiresAt: expiresAt.length === 16 ? `${expiresAt}:00` : expiresAt,
      maxTotalUses: totalUses,
      maxUsesPerCustomer: perCust,
      enabled,
    }

    const mutation = editing
      ? updatePromo.mutateAsync({ id: editing.id, body: payload })
      : createPromo.mutateAsync(payload)

    mutation
      .then(() => {
        toast.success(editing ? t('retention.updatedToast') : t('retention.createdToast'))
        setDialogOpen(false)
      })
      .catch((err) => setFormError(toApiError(err).message))
  }

  const dash = insightsQuery.data
  const promos = promosQuery.data ?? []

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('retention.title')}
        breadcrumbs={[
          { label: t('settings.teamBreadcrumb') },
          { label: t('nav.retentionPromos') },
        ]}
        actions={
          <Button type="button" size="sm" className="" onClick={openCreate}>
            <Plus className="size-4" aria-hidden />
            {t('retention.newPromoBtn')}
          </Button>
        }
      />

      <QuietRegularsCard />

      {/* Date Filters */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['TODAY', t('reports.presetToday')],
              ['LAST_7', t('reports.presetLast7')],
              ['LAST_30', t('reports.presetLast30')],
              ['THIS_MONTH', t('reports.presetThisMonth')],
              ['CUSTOM', t('reports.presetCustom')],
            ] as const
          ).map(([key, label]) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={preset === key ? 'default' : 'outline'}
              className="rounded-full text-xs"
              onClick={() => handlePreset(key)}
            >
              {label}
            </Button>
          ))}
          {preset === 'CUSTOM' && (
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label={t('reports.fromDate')}
                value={fromDate}
                max={toDate}
                onChange={(e) => e.target.value && setFromDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
              <span className="text-muted-foreground text-xs">{t('reports.toSeparator')}</span>
              <Input
                type="date"
                aria-label={t('reports.toDate')}
                value={toDate}
                min={fromDate}
                max={today}
                onChange={(e) => e.target.value && setToDate(e.target.value)}
                className="h-8 w-36 text-xs"
              />
            </div>
          )}
        </div>
      </Card>

      {insightsQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      ) : insightsQuery.isError || !dash ? (
        <ErrorState onRetry={() => void insightsQuery.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label={t('retention.totalCustomers')}
              value={String(dash.totalCustomers)}
              hint={t('retention.newInPeriod', { count: dash.newCustomersInPeriod })}
              icon={<Users className="size-5" />}
            />
            <Stat
              label={t('retention.repeatCustomers')}
              value={`${dash.repeatCustomers} (${dash.repeatPurchaseRate}%)`}
              hint={t('retention.avgOrdersHint', { avg: dash.averageOrderFrequency })}
              icon={<Repeat className="size-5" />}
              tone="positive"
            />
            <Stat
              label={t('retention.highValue')}
              value={String(dash.highValueCustomers)}
              hint={t('retention.avgSpendHint', { amount: formatMoney(dash.averageLifetimeSpend) })}
              icon={<Award className="size-5" />}
            />
            <Stat
              label={t('retention.inactiveCustomers')}
              value={String(dash.inactiveCustomers)}
              hint={t('retention.daysSinceOrder', { days: dash.inactiveDaysThreshold })}
              icon={<UserCheck className="size-5" />}
              tone={dash.inactiveCustomers > 0 ? 'warning' : 'neutral'}
            />
          </div>

          {/* Customer Segmentation & Targeting */}
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base">{t('retention.segmentationTitle')}</CardTitle>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label={t('retention.sortAria')}
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'spend' | 'orders' | 'recent')}
                    className="border-input bg-card h-8 rounded-lg border px-2 text-xs"
                  >
                    <option value="spend">{t('retention.sortSpend')}</option>
                    <option value="orders">{t('retention.sortOrders')}</option>
                    <option value="recent">{t('retention.sortRecent')}</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1 sm:max-w-xs">
                  <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
                  <Input
                    aria-label={t('retention.searchAria')}
                    placeholder={t('retention.searchPlaceholder')}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(0)
                    }}
                    className="pl-9"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['ALL', 'HIGH_VALUE', 'REPEAT', 'NEW', 'INACTIVE', 'ACTIVE'] as const).map(
                    (seg) => (
                      <Button
                        key={seg}
                        type="button"
                        size="sm"
                        variant={segment === seg ? 'default' : 'outline'}
                        className="rounded-full text-xs"
                        onClick={() => {
                          setSegment(seg)
                          setPage(0)
                        }}
                      >
                        {segmentLabel(seg)}
                      </Button>
                    ),
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {dash.customers.length === 0 ? (
                <EmptyState
                  icon={<Users className="size-7" aria-hidden />}
                  title={t('retention.noCustomersTitle')}
                  description={t('retention.noCustomersDesc')}
                />
              ) : (
                <div className="space-y-3">
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[640px] text-left text-sm">
                      <thead className="bg-muted/50 text-xs uppercase">
                        <tr>
                          <th className="px-3 py-2">{t('retention.colCustomer')}</th>
                          <th className="px-3 py-2">{t('retention.colSegment')}</th>
                          <th className="px-3 py-2 text-right">{t('retention.colOrders')}</th>
                          <th className="px-3 py-2 text-right">{t('retention.colTotalSpend')}</th>
                          <th className="px-3 py-2 text-right">{t('retention.colAov')}</th>
                          <th className="px-3 py-2 text-right">{t('retention.colLoyalty')}</th>
                          <th className="px-3 py-2">{t('retention.colLastOrder')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {dash.customers.map((c) => (
                          <tr key={c.customerId} className="hover:bg-muted/30">
                            <td className="px-3 py-2">
                              <p className="font-semibold">{c.fullName}</p>
                              <p className="text-muted-foreground text-xs">{c.phone}</p>
                            </td>
                            <td className="px-3 py-2">
                              <Badge
                                variant={
                                  c.segment === 'HIGH_VALUE' || c.segment === 'REPEAT'
                                    ? 'success'
                                    : c.segment === 'INACTIVE'
                                      ? 'warning'
                                      : 'secondary'
                                }
                              >
                                {segmentLabel(c.segment)}
                              </Badge>
                            </td>
                            <td className="px-3 py-2 text-right">{c.totalOrders}</td>
                            <td className="px-3 py-2 text-right">
                              <MoneyDisplay value={c.totalSpend} className="font-semibold" />
                            </td>
                            <td className="px-3 py-2 text-right">
                              <MoneyDisplay value={c.averageOrderValue} />
                            </td>
                            <td className="px-3 py-2 text-right text-xs">
                              {t('reports.ptsUnit', { count: c.loyaltyBalance })}
                            </td>
                            <td className="text-muted-foreground px-3 py-2 text-xs">
                              {c.lastOrderDate
                                ? `${fmtDate(c.lastOrderDate)} (${t('retention.daysAgo', {
                                    days: c.daysSinceLastOrder,
                                  })})`
                                : t('retention.never')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">
                      {t('retention.showingCount', {
                        shown: dash.customers.length,
                        total: dash.totalMatchingCustomers,
                      })}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={page === 0}
                        onClick={() => setPage((p) => Math.max(0, p - 1))}
                      >
                        {t('retention.prevBtn')}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={(page + 1) * dash.size >= dash.totalMatchingCustomers}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        {t('retention.nextBtn')}
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {/* Promotional Offers Management */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="text-primary size-4" aria-hidden />
            {t('retention.promosTitle')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {promos.length === 0 ? (
            <EmptyState
              icon={<Tag className="size-7" aria-hidden />}
              title={t('retention.noPromosTitle')}
              description={t('retention.noPromosDesc')}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {promos.map((offer) => (
                <Card key={offer.id} className="flex flex-col justify-between space-y-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="font-mono font-bold">
                        {offer.code}
                      </Badge>
                      <Switch
                        checked={offer.enabled}
                        aria-label={t('retention.toggleOfferAria', { code: offer.code })}
                        onCheckedChange={(val) =>
                          togglePromo.mutate({ id: offer.id, enabled: val })
                        }
                      />
                    </div>
                    <p className="font-display font-bold">{offer.name}</p>
                    <p className="text-primary text-xs font-semibold">
                      {offer.discountType === 'PERCENTAGE'
                        ? t('retention.pctOff', { val: offer.discountValue })
                        : t('retention.flatOff', { val: formatMoney(offer.discountValue) })}
                      {offer.maxDiscountAmount
                        ? ` ${t('retention.maxDiscHint', { amount: formatMoney(offer.maxDiscountAmount) })}`
                        : ''}
                      {offer.minOrderAmount > 0
                        ? ` · ${t('retention.minHint', { amount: formatMoney(offer.minOrderAmount) })}`
                        : ''}
                    </p>
                    <p className="text-muted-foreground text-xs">
                      {t('retention.usedCount', { count: offer.totalUsed })}
                      {offer.maxTotalUses ? ` / ${offer.maxTotalUses}` : ''} ·{' '}
                      {t('retention.perCustomer', { count: offer.maxUsesPerCustomer })}
                    </p>
                    <p className="text-muted-foreground text-[11px]">
                      {fmtDate(offer.startsAt)} – {fmtDate(offer.expiresAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className=""
                    onClick={() => openEdit(offer)}
                  >
                    {t('retention.editOfferBtn')}
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t('retention.editOfferTitle', { code: editing.code })
                : t('retention.createOfferTitle')}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveOffer} noValidate className="space-y-3">
            {formError && (
              <div role="alert" className="bg-tomato-light text-tomato rounded-lg p-3 text-sm">
                {formError}
              </div>
            )}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="promo-name">{t('retention.offerNameLabel')}</Label>
                <Input id="promo-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="promo-code">{t('retention.promoCodeLabel')}</Label>
                <Input
                  id="promo-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="promo-desc">{t('retention.descOptional')}</Label>
              <Input
                id="promo-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor="promo-type">{t('retention.typeLabel')}</Label>
                <select
                  id="promo-type"
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as PromoDiscountType)}
                  className="border-input bg-card h-10 w-full rounded-lg border px-2 text-sm"
                >
                  <option value="PERCENTAGE">{t('retention.typePct')}</option>
                  <option value="FIXED">{t('retention.typeFixed')}</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="promo-val">{t('retention.discountValueLabel')}</Label>
                <Input
                  id="promo-val"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="promo-min">{t('retention.minOrderLabel')}</Label>
                <Input
                  id="promo-min"
                  type="number"
                  min="0"
                  step="1"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {discountType === 'PERCENTAGE' && (
                <div className="space-y-1">
                  <Label htmlFor="promo-max-disc">{t('retention.maxDiscountLabel')}</Label>
                  <Input
                    id="promo-max-disc"
                    type="number"
                    min="1"
                    value={maxDiscountAmount}
                    onChange={(e) => setMaxDiscountAmount(e.target.value)}
                  />
                </div>
              )}
              <div className="space-y-1">
                <Label htmlFor="promo-max-uses">{t('retention.maxTotalUsesLabel')}</Label>
                <Input
                  id="promo-max-uses"
                  type="number"
                  min="1"
                  placeholder={t('retention.unlimitedPlaceholder')}
                  value={maxTotalUses}
                  onChange={(e) => setMaxTotalUses(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="promo-per-cust">{t('retention.perCustomerLabel')}</Label>
                <Input
                  id="promo-per-cust"
                  type="number"
                  min="1"
                  value={maxUsesPerCustomer}
                  onChange={(e) => setMaxUsesPerCustomer(e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="promo-start">{t('retention.startsAtLabel')}</Label>
                <Input
                  id="promo-start"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="promo-end">{t('retention.expiresAtLabel')}</Label>
                <Input
                  id="promo-end"
                  type="datetime-local"
                  value={expiresAt}
                  onChange={(e) => setExpiresAt(e.target.value)}
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                {t('common.cancel')}
              </Button>
              <Button type="submit" disabled={createPromo.isPending || updatePromo.isPending}>
                {t('retention.saveOfferBtn')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
