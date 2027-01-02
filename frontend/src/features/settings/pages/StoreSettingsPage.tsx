import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Clock, MapPin, Save, Store, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { toApiError } from '@/lib/api'
import { formatClock } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import { isAlwaysNextDay } from '../deliveryDay'
import { DeliveryHoursCard } from '../components/DeliveryHoursCard'
import { SettingHistoryCard } from '../components/SettingHistoryCard'
import { useStoreSettings, useUpdateStoreSettings } from '../hooks'
import { ShopRulesCard } from '@/features/shop-rules/components/ShopRulesCard'
import { ShopContactCard } from '@/features/shop-contact/components/ShopContactCard'
import { QuestionCheckCard } from '@/features/assistant/components/QuestionCheckCard'
import { LoyaltySettingsCard } from '@/features/loyalty/components/LoyaltySettingsCard'

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/

export default function StoreSettingsPage() {
  const { t } = useTranslation()
  const settingsQuery = useStoreSettings()
  const updateMutation = useUpdateStoreSettings()

  const [storeOpen, setStoreOpen] = useState(true)
  const [deliveryFee, setDeliveryFee] = useState('30')
  const [freeDeliveryAbove, setFreeDeliveryAbove] = useState('300')
  const [minOrder, setMinOrder] = useState('150')
  const [cutoffTime, setCutoffTime] = useState('18:00')
  const [pincodes, setPincodes] = useState<string[]>([])

  const [formError, setFormError] = useState<string | null>(null)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  useEffect(() => {
    if (settingsQuery.data) {
      setStoreOpen(settingsQuery.data.storeOpen)
      setDeliveryFee(String(settingsQuery.data.deliveryFee))
      setFreeDeliveryAbove(String(settingsQuery.data.freeDeliveryAbove))
      setMinOrder(String(settingsQuery.data.minOrder))
      setCutoffTime(settingsQuery.data.cutoffTime)
      setPincodes(settingsQuery.data.pincodes)
    }
  }, [settingsQuery.data])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (updateMutation.isPending) return

    setFormError(null)
    setSaveSuccess(null)

    const feeNum = Number(deliveryFee)
    const freeNum = Number(freeDeliveryAbove)
    const minNum = Number(minOrder)

    if (deliveryFee.trim() === '' || Number.isNaN(feeNum) || feeNum < 0) {
      setFormError(t('settings.errFee'))
      return
    }
    if (freeDeliveryAbove.trim() === '' || Number.isNaN(freeNum) || freeNum < 0) {
      setFormError(t('settings.errFreeAbove'))
      return
    }
    if (minOrder.trim() === '' || Number.isNaN(minNum) || minNum < 0) {
      setFormError(t('settings.errMinOrder'))
      return
    }
    if (!TIME_24H_REGEX.test(cutoffTime.trim())) {
      setFormError(t('settings.errCutoff'))
      return
    }

    try {
      await updateMutation.mutateAsync({
        pincodes,
        minOrder: minNum,
        deliveryFee: feeNum,
        freeDeliveryAbove: freeNum,
        cutoffTime: cutoffTime.trim(),
        storeOpen,
      })
      const msg = t('settings.saved')
      setSaveSuccess(msg)
      toast.success(msg)
    } catch (err) {
      setFormError(toApiError(err).message)
    }
  }

  return (
    <PageShell>
      <PageHeader
        title={t('settings.title')}
        breadcrumbs={[{ label: t('staff.groups.admin') }, { label: t('nav.storeSettings') }]}
      />

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
        {settingsQuery.isPending ? (
          <div className="space-y-4">
            <div className="skeleton h-24 rounded-xl" />
            <div className="skeleton h-48 rounded-xl" />
            <div className="skeleton h-36 rounded-xl" />
          </div>
        ) : settingsQuery.isError ? (
          <ErrorState onRetry={() => void settingsQuery.refetch()} />
        ) : (
          <form onSubmit={handleSave} noValidate className="space-y-4">
            <Panel
              title={t('settings.availabilityTitle')}
              description={t('settings.availabilityDesc')}
              icon={<Store className="text-primary" aria-hidden />}
              action={
                <Switch
                  checked={storeOpen}
                  onCheckedChange={setStoreOpen}
                  aria-label={t('settings.storeSwitchAria')}
                />
              }
            >
              <Badge variant={storeOpen ? 'success' : 'warning'} className="self-start">
                {storeOpen ? t('settings.openForOrders') : t('settings.paused')}
              </Badge>
            </Panel>

            <Panel
              title={t('settings.deliverySettingsTitle')}
              icon={<Truck className="text-primary" aria-hidden />}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  id="settings-delivery-fee"
                  label={t('settings.deliveryFeeLabel')}
                  hint={t('settings.deliveryFeeHint', {
                    amount: formatPrice(Number(deliveryFee || 0)),
                  })}
                >
                  <Input
                    id="settings-delivery-fee"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={deliveryFee}
                    onChange={(e) => setDeliveryFee(e.target.value)}
                  />
                </Field>
                <Field
                  id="settings-free-above"
                  label={t('settings.freeAboveLabel')}
                  hint={t('settings.freeAboveHint', {
                    amount: formatPrice(Number(freeDeliveryAbove || 0)),
                  })}
                >
                  <Input
                    id="settings-free-above"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={freeDeliveryAbove}
                    onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                  />
                </Field>
              </div>
              <div className="border-border/70 flex items-start justify-between gap-3 border-t pt-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-semibold">
                    <MapPin className="text-primary size-4 shrink-0" aria-hidden />
                    {t('settings.nationwideTitle')}
                  </p>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {t('settings.nationwideDesc')}
                  </p>
                </div>
                <Badge variant="success" className="shrink-0">
                  {t('settings.nationwideBadge')}
                </Badge>
              </div>
            </Panel>

            <Panel
              title={t('settings.orderRulesTitle')}
              icon={<Clock className="text-primary" aria-hidden />}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  id="settings-min-order"
                  label={t('settings.minOrderLabel')}
                  hint={t('settings.minOrderHint', { amount: formatPrice(Number(minOrder || 0)) })}
                >
                  <Input
                    id="settings-min-order"
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    value={minOrder}
                    onChange={(e) => setMinOrder(e.target.value)}
                  />
                </Field>
                <Field
                  id="settings-cutoff"
                  label={t('settings.cutoffLabel')}
                  hint={t(
                    isAlwaysNextDay(cutoffTime) ? 'settings.cutoffMidnight' : 'settings.cutoffHint',
                    {
                      time: formatClock(cutoffTime || '18:00', t),
                    },
                  )}
                >
                  <Input
                    id="settings-cutoff"
                    type="time"
                    value={cutoffTime}
                    onChange={(e) => setCutoffTime(e.target.value)}
                  />
                </Field>
              </div>
            </Panel>

            <FormMessage tone="error">{formError}</FormMessage>
            <FormMessage tone="success">{saveSuccess}</FormMessage>
            <div className="flex justify-end">
              <Button type="submit" className="w-full sm:w-auto" loading={updateMutation.isPending}>
                <Save aria-hidden />
                {t('settings.saveSettingsBtn')}
              </Button>
            </div>
          </form>
        )}

        <div className="min-w-0 space-y-4">
          <DeliveryHoursCard />
          <ShopRulesCard />
          <ShopContactCard />
          <LoyaltySettingsCard />
          <QuestionCheckCard />
          <SettingHistoryCard />
        </div>
      </div>
    </PageShell>
  )
}
