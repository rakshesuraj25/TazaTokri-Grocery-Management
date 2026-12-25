import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Save, SlidersHorizontal } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { toApiError } from '@/lib/api'
import { dec, isValidDecimal } from '@/lib/money'
import { useSaveShopRules, useShopRules } from '../api'

const KEEP = [
  { field: 'keepKg', unit: 'KG', step: '0.5' },
  { field: 'keepBunch', unit: 'BUNCH', step: '1' },
  { field: 'keepPiece', unit: 'PIECE', step: '1' },
] as const
type KeepField = (typeof KEEP)[number]['field']

/** Stock kept for the counter, and whether prices use each vegetable's own wastage. */
export function ShopRulesCard() {
  const { t } = useTranslation()
  const query = useShopRules()
  const save = useSaveShopRules()
  const [keep, setKeep] = useState<Record<KeepField, string>>({
    keepKg: '0',
    keepBunch: '0',
    keepPiece: '0',
  })
  const [realWastage, setRealWastage] = useState(false)
  const [cashLimit, setCashLimit] = useState('0')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!query.data) return
    const saved = query.data
    setKeep({
      keepKg: String(Number(saved.keepKg)),
      keepBunch: String(Number(saved.keepBunch)),
      keepPiece: String(Number(saved.keepPiece)),
    })
    setRealWastage(saved.useRealWastage)
    setCashLimit(String(Number(saved.firstCashLimit ?? 0)))
  }, [query.data])

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    const numbers = Object.values(keep).map((v) => v.trim() || '0')
    if (numbers.some((v) => !isValidDecimal(v, 3) || dec(v).lt(0) || dec(v).gt(999))) {
      setError(t('shopRules.keepInvalid'))
      return
    }
    const limit = cashLimit.trim() || '0'
    if (!isValidDecimal(limit, 2) || dec(limit).lt(0) || dec(limit).gt(99999)) {
      setError(t('shopRules.cashInvalid'))
      return
    }
    save.mutate(
      {
        keepKg: keep.keepKg || '0',
        keepBunch: keep.keepBunch || '0',
        keepPiece: keep.keepPiece || '0',
        useRealWastage: realWastage,
        firstCashLimit: limit,
      },
      {
        onSuccess: () => toast.success(t('shopRules.saved')),
        onError: (err) => setError(toApiError(err).message),
      },
    )
  }

  if (query.isPending) return <div className="skeleton h-64 rounded-xl" />
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  return (
    <Panel
      title={t('shopRules.title')}
      description={t('shopRules.description')}
      icon={<SlidersHorizontal className="text-primary" aria-hidden />}
    >
      <form onSubmit={handleSave} noValidate className="space-y-5">
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">{t('shopRules.keepTitle')}</legend>
          <p className="text-muted-foreground text-xs">{t('shopRules.keepHint')}</p>
          <div className="grid grid-cols-3 gap-3">
            {KEEP.map(({ field, unit, step }) => (
              <Field key={field} id={`rule-${field}`} label={t(`units.${unit}`)}>
                <Input
                  id={`rule-${field}`}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step={step}
                  value={keep[field]}
                  onChange={(e) => setKeep((k) => ({ ...k, [field]: e.target.value }))}
                />
              </Field>
            ))}
          </div>
        </fieldset>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p id="rule-wastage" className="text-sm font-semibold">
              {t('shopRules.wastageTitle')}
            </p>
            <p className="text-muted-foreground text-xs">{t('shopRules.wastageHint')}</p>
          </div>
          <Switch
            checked={realWastage}
            onCheckedChange={setRealWastage}
            aria-labelledby="rule-wastage"
          />
        </div>
        <Field
          id="rule-cash-limit"
          label={t('shopRules.cashTitle')}
          hint={t('shopRules.cashHint')}
        >
          <Input
            id="rule-cash-limit"
            type="number"
            inputMode="decimal"
            min="0"
            step="50"
            className="max-w-40"
            value={cashLimit}
            onChange={(e) => setCashLimit(e.target.value)}
          />
        </Field>
        <FormMessage tone="error">{error}</FormMessage>
        <div className="flex justify-end">
          <Button type="submit" className="max-sm:w-full" loading={save.isPending}>
            <Save aria-hidden />
            {t('shopRules.saveBtn')}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
