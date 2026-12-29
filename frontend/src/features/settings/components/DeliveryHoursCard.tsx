import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Moon, Save, Sunrise, Truck } from 'lucide-react'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { toApiError } from '@/lib/api'
import { DEFAULT_DELIVERY_HOURS, type DeliveryHours } from '@/lib/businessRules'
import { formatClock } from '@/lib/i18nFormatters'
import { deliveryDayText } from '../deliveryDay'
import { useStoreSettings, useUpdateDeliveryHours } from '../hooks'

const ROUNDS = [
  { key: 'morning', icon: Sunrise, from: 'morningFrom', to: 'morningTo' },
  { key: 'evening', icon: Moon, from: 'eveningFrom', to: 'eveningTo' },
] as const

/** Owner: the hours of the morning and the evening round, and what a customer reads because of them. */
export function DeliveryHoursCard() {
  const { t } = useTranslation()
  const settings = useStoreSettings()
  const save = useUpdateDeliveryHours()
  const [hours, setHours] = useState<DeliveryHours>(DEFAULT_DELIVERY_HOURS)
  const saved = settings.data?.deliveryHours
  const cutoffTime = settings.data?.cutoffTime ?? ''

  useEffect(() => {
    if (saved) setHours(saved)
  }, [saved])

  // The page itself shows the loading and the error; an older server has no hours yet.
  if (!saved) return null

  const isOk =
    [hours.morningFrom, hours.morningTo, hours.eveningFrom, hours.eveningTo].every(Boolean) &&
    hours.morningFrom < hours.morningTo &&
    hours.morningTo <= hours.eveningFrom &&
    hours.eveningFrom < hours.eveningTo

  return (
    <Panel
      title={t('settings.hours.title')}
      description={t('settings.hours.description')}
      icon={<Truck className="text-primary" aria-hidden />}
      action={
        <Switch
          checked={hours.shown}
          onCheckedChange={(shown) => setHours((now) => ({ ...now, shown }))}
          aria-label={t('settings.hours.title')}
        />
      }
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          if (!isOk) return
          save.mutate(hours, {
            onSuccess: () => toast.success(t('settings.saved')),
            onError: (error) => toast.error(toApiError(error).message),
          })
        }}
      >
        {ROUNDS.map((round) => (
          <fieldset key={round.key} disabled={!hours.shown} className="disabled:opacity-60">
            <legend className="mb-2 flex items-center gap-1.5 text-sm font-semibold">
              <round.icon className="text-primary size-4" aria-hidden />
              {t(`settings.hours.${round.key}`)}
            </legend>
            <div className="grid grid-cols-2 gap-3">
              {([round.from, round.to] as const).map((key, i) => (
                <Field
                  key={key}
                  id={`hours-${key}`}
                  label={t(i === 0 ? 'settings.hours.from' : 'settings.hours.to')}
                >
                  <Input
                    id={`hours-${key}`}
                    type="time"
                    value={hours[key]}
                    onChange={(event) => {
                      const { value } = event.target
                      setHours((now) => ({ ...now, [key]: value }))
                    }}
                  />
                </Field>
              ))}
            </div>
          </fieldset>
        ))}
        {!isOk ? (
          <FormMessage tone="error">{t('settings.hours.wrong')}</FormMessage>
        ) : (
          <>
            <p
              className="bg-surface-subtle rounded-lg px-3 py-2 text-sm"
              data-testid="hours-example"
            >
              <span className="text-muted-foreground block text-xs">
                {t('settings.hours.customerReads')}
              </span>
              {deliveryDayText({ cutoffTime, deliveryHours: hours }, t)}
            </p>
            {hours.shown && cutoffTime > hours.eveningFrom && (
              <p
                className="bg-turmeric-light text-turmeric-foreground rounded-lg px-3 py-2 text-sm"
                data-testid="hours-late-cutoff"
              >
                {t('settings.hours.lateCutoff', {
                  time: formatClock(cutoffTime, t),
                  end: formatClock(hours.eveningTo, t),
                  start: formatClock(hours.eveningFrom, t),
                })}
              </p>
            )}
          </>
        )}
        <Button type="submit" disabled={!isOk} loading={save.isPending}>
          <Save aria-hidden />
          {t('settings.hours.save')}
        </Button>
      </form>
    </Panel>
  )
}
