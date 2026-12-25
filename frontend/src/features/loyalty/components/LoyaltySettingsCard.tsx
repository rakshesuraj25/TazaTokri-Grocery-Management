import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Award, Save } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { toApiError } from '@/lib/api'
import {
  DEFAULT_LOYALTY_SETTINGS,
  useOwnerLoyaltySettings,
  useUpdateOwnerLoyaltySettings,
} from '../api'

export function LoyaltySettingsCard() {
  const { t } = useTranslation()
  const query = useOwnerLoyaltySettings()
  const update = useUpdateOwnerLoyaltySettings()

  const [enabled, setEnabled] = useState(DEFAULT_LOYALTY_SETTINGS.enabled)
  const [pointsPer100Inr, setPointsPer100Inr] = useState(
    String(DEFAULT_LOYALTY_SETTINGS.pointsPer100Inr),
  )
  const [rupeesPerPoint, setRupeesPerPoint] = useState(
    String(DEFAULT_LOYALTY_SETTINGS.rupeesPerPoint),
  )
  const [minRedeemPoints, setMinRedeemPoints] = useState(
    String(DEFAULT_LOYALTY_SETTINGS.minRedeemPoints),
  )
  const [maxRedeemPointsPerOrder, setMaxRedeemPointsPerOrder] = useState(
    String(DEFAULT_LOYALTY_SETTINGS.maxRedeemPointsPerOrder),
  )
  const [expiryDays, setExpiryDays] = useState('')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!query.data) return
    setEnabled(query.data.enabled)
    setPointsPer100Inr(String(query.data.pointsPer100Inr))
    setRupeesPerPoint(String(query.data.rupeesPerPoint))
    setMinRedeemPoints(String(query.data.minRedeemPoints))
    setMaxRedeemPointsPerOrder(String(query.data.maxRedeemPointsPerOrder))
    setExpiryDays(query.data.expiryDays ? String(query.data.expiryDays) : '')
  }, [query.data])

  const handleSave = () => {
    setError(null)
    const earnRate = Number(pointsPer100Inr)
    const rupeeRate = Number(rupeesPerPoint)
    const minPts = Number(minRedeemPoints)
    const maxPts = Number(maxRedeemPointsPerOrder)
    const exp = expiryDays.trim() === '' ? null : Number(expiryDays)

    if (!Number.isFinite(earnRate) || earnRate < 0) {
      setError(t('loyalty.errEarnRate'))
      return
    }
    if (!Number.isFinite(rupeeRate) || rupeeRate <= 0) {
      setError(t('loyalty.errRupeeRate'))
      return
    }
    if (!Number.isInteger(minPts) || minPts < 1) {
      setError(t('loyalty.errMinPts'))
      return
    }
    if (!Number.isInteger(maxPts) || maxPts < minPts) {
      setError(t('loyalty.errMaxPts'))
      return
    }
    if (exp !== null && (!Number.isInteger(exp) || exp < 1)) {
      setError(t('loyalty.errExpiry'))
      return
    }

    update.mutate(
      {
        enabled,
        pointsPer100Inr: earnRate,
        rupeesPerPoint: rupeeRate,
        minRedeemPoints: minPts,
        maxRedeemPointsPerOrder: maxPts,
        expiryDays: exp,
      },
      {
        onSuccess: () => toast.success(t('loyalty.updatedToast')),
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  if (query.isLoading) return <div className="skeleton h-72 rounded-xl" />
  // Without the saved numbers the form would show the standard ones, and saving would overwrite the shop's own.
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  return (
    <Panel
      title={t('loyalty.settingsTitle')}
      description={t('loyalty.settingsDesc')}
      icon={<Award className="text-primary" aria-hidden />}
      action={
        <Switch
          id="loyalty-enabled"
          checked={enabled}
          onCheckedChange={setEnabled}
          aria-label={t('loyalty.settingsTitle')}
        />
      }
    >
      <Badge variant={enabled ? 'success' : 'warning'} className="self-start">
        {enabled ? t('loyalty.enabled') : t('loyalty.disabled')}
      </Badge>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field id="loyalty-earn-rate" label={t('loyalty.earnRateLabel')}>
          <Input
            id="loyalty-earn-rate"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.5"
            value={pointsPer100Inr}
            onChange={(e) => setPointsPer100Inr(e.target.value)}
          />
        </Field>
        <Field id="loyalty-rupee-rate" label={t('loyalty.rupeeRateLabel')}>
          <Input
            id="loyalty-rupee-rate"
            type="number"
            inputMode="decimal"
            min="0.01"
            step="0.25"
            value={rupeesPerPoint}
            onChange={(e) => setRupeesPerPoint(e.target.value)}
          />
        </Field>
        <Field id="loyalty-min-pts" label={t('loyalty.minRedeemLabel')}>
          <Input
            id="loyalty-min-pts"
            type="number"
            inputMode="decimal"
            min="1"
            value={minRedeemPoints}
            onChange={(e) => setMinRedeemPoints(e.target.value)}
          />
        </Field>
        <Field id="loyalty-max-pts" label={t('loyalty.maxRedeemLabel')}>
          <Input
            id="loyalty-max-pts"
            type="number"
            inputMode="decimal"
            min="1"
            value={maxRedeemPointsPerOrder}
            onChange={(e) => setMaxRedeemPointsPerOrder(e.target.value)}
          />
        </Field>
        <Field id="loyalty-expiry" label={t('loyalty.expiryLabel')}>
          <Input
            id="loyalty-expiry"
            type="number"
            inputMode="decimal"
            min="1"
            placeholder={t('loyalty.noExpiryPlaceholder')}
            value={expiryDays}
            onChange={(e) => setExpiryDays(e.target.value)}
          />
        </Field>
      </div>

      <FormMessage tone="error">{error}</FormMessage>
      <div className="flex justify-end">
        <Button
          type="button"
          variant="outline"
          className="w-full sm:w-auto"
          loading={update.isPending}
          onClick={handleSave}
        >
          <Save aria-hidden />
          {t('loyalty.saveBtn')}
        </Button>
      </div>
    </Panel>
  )
}
