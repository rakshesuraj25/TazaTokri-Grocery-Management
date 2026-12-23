import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckCircle2, Clock, Loader2, MapPin, Save, Store, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { toApiError } from '@/lib/api'
import { formatMoney } from '@/lib/money'
import { useStoreSettings, useUpdateStoreSettings } from '../hooks'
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
    <div className="mx-auto max-w-4xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('settings.title')}
        breadcrumbs={[
          { label: t('settings.teamBreadcrumb') },
          { label: t('nav.storeSettings') },
        ]}
      />

      {settingsQuery.isPending || settingsQuery.isLoading ? (
        <div className="space-y-4">
          <div className="skeleton h-28 rounded-2xl" />
          <div className="skeleton h-40 rounded-2xl" />
        </div>
      ) : settingsQuery.isError ? (
        <ErrorState onRetry={() => void settingsQuery.refetch()} />
      ) : (
        <form onSubmit={handleSave} noValidate className="space-y-5">
          {formError && (
            <div
              role="alert"
              className="bg-destructive/10 text-destructive border-destructive/20 rounded-xl border px-3.5 py-2.5 text-sm font-medium"
            >
              {formError}
            </div>
          )}
          {saveSuccess && (
            <div
              role="status"
              className="bg-primary/10 text-primary border-primary/20 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-medium"
            >
              <CheckCircle2 className="size-4 shrink-0" aria-hidden />
              <span>{saveSuccess}</span>
            </div>
          )}

          {/* 1. Store & Availability */}
          <Card className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Store className="text-primary size-5" aria-hidden />
                <div>
                  <h2 className="font-display text-base font-bold">
                    {t('settings.availabilityTitle')}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {t('settings.availabilityDesc')}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Badge variant={storeOpen ? 'success' : 'warning'}>
                  {storeOpen ? t('settings.openForOrders') : t('settings.paused')}
                </Badge>
                <Switch
                  checked={storeOpen}
                  onCheckedChange={setStoreOpen}
                  aria-label={t('settings.storeSwitchAria')}
                />
              </div>
            </div>
          </Card>

          {/* 2. Delivery Settings */}
          <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Truck className="text-primary size-5" aria-hidden />
              <h2 className="font-display text-base font-bold">
                {t('settings.deliverySettingsTitle')}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-delivery-fee">{t('settings.deliveryFeeLabel')}</Label>
                <Input
                  id="settings-delivery-fee"
                  type="number"
                  min="0"
                  step="1"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  {t('settings.deliveryFeeHint', {
                    amount: formatMoney(Number(deliveryFee || 0)),
                  })}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-free-above">{t('settings.freeAboveLabel')}</Label>
                <Input
                  id="settings-free-above"
                  type="number"
                  min="0"
                  step="1"
                  value={freeDeliveryAbove}
                  onChange={(e) => setFreeDeliveryAbove(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  {t('settings.freeAboveHint', {
                    amount: formatMoney(Number(freeDeliveryAbove || 0)),
                  })}
                </p>
              </div>
            </div>
          </Card>

          {/* 3. Nationwide Delivery Coverage */}
          <Card className="space-y-2 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="text-primary size-5" aria-hidden />
                <div>
                  <h2 className="font-display text-base font-bold">
                    {t('settings.nationwideTitle', { defaultValue: 'Nationwide Delivery Coverage' })}
                  </h2>
                  <p className="text-muted-foreground text-xs">
                    {t('settings.nationwideDesc', {
                      defaultValue:
                        'Delivery is enabled across India for all valid 6-digit Indian PIN codes. No manual PIN-code registration is required.',
                    })}
                  </p>
                </div>
              </div>
              <Badge variant="success">
                {t('settings.nationwideBadge', { defaultValue: 'All India' })}
              </Badge>
            </div>
          </Card>

          {/* 4. Order Rules */}
          <Card className="space-y-4 p-4 sm:p-5">
            <div className="flex items-center gap-2">
              <Clock className="text-primary size-5" aria-hidden />
              <h2 className="font-display text-base font-bold">
                {t('settings.orderRulesTitle')}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="settings-min-order">{t('settings.minOrderLabel')}</Label>
                <Input
                  id="settings-min-order"
                  type="number"
                  min="0"
                  step="1"
                  value={minOrder}
                  onChange={(e) => setMinOrder(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  {t('settings.minOrderHint', {
                    amount: formatMoney(Number(minOrder || 0)),
                  })}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="settings-cutoff">{t('settings.cutoffLabel')}</Label>
                <Input
                  id="settings-cutoff"
                  type="time"
                  value={cutoffTime}
                  onChange={(e) => setCutoffTime(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  {t('settings.cutoffHint', { time: cutoffTime || '18:00' })}
                </p>
              </div>
            </div>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" disabled={updateMutation.isPending} className="px-6">
              {updateMutation.isPending ? (
                <Loader2 className="size-4 animate-spin" aria-hidden />
              ) : (
                <Save className="size-4" aria-hidden />
              )}
              {updateMutation.isPending ? t('pricing.savingPrice') : t('settings.saveSettingsBtn')}
            </Button>
          </div>
        </form>
      )}

      <LoyaltySettingsCard />
    </div>
  )
}
