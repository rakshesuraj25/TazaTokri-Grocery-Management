import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Card } from '@/components/ui/card'
import { roundsText } from '@/features/settings/deliveryDay'
import { usePublicStoreSettings } from '@/features/settings/hooks'
import { formatClock } from '@/lib/i18nFormatters'
import { formatMoney } from '@/lib/money'
import { POLICIES, POLICY_DATE, type PolicyId } from '../policies'

/** Privacy, terms and refunds: the text is in policies.ts, in all three languages. */
export default function PolicyPage({ id }: { id: PolicyId }) {
  const { t, i18n } = useTranslation()
  const { settings } = usePublicStoreSettings()
  const lang = i18n.language.startsWith('mr') ? 'mr' : i18n.language.startsWith('hi') ? 'hi' : 'en'
  const rounds = roundsText(settings, t)
  const values: Record<string, string> = {
    minOrder: formatMoney(settings.minOrder),
    fee: formatMoney(settings.deliveryFee),
    freeAbove: formatMoney(settings.freeDeliveryAbove),
    cutoff: formatClock(settings.cutoffTime, t),
    rounds: rounds && t('legal.rounds', { hours: rounds }),
  }
  const fill = (text: string) =>
    text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? '').trim()

  return (
    <PageShell className="max-w-3xl">
      <PageHeader
        title={t(`legal.${id}`)}
        subtitle={t('legal.updated', { date: POLICY_DATE })}
        serif
      />
      <Card className="space-y-5 p-4 sm:p-6">
        {POLICIES[lang][id].map((section) => (
          <section key={section.title} className="space-y-1.5">
            <h2 className="text-base font-bold">{section.title}</h2>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
              {section.points.map((point) => (
                <li key={point}>{fill(point)}</li>
              ))}
            </ul>
          </section>
        ))}
        <p className="border-t pt-4 text-sm">
          {t('legal.questions')}{' '}
          <Link to="/contact" className="text-primary font-semibold underline">
            {t('legal.contact')}
          </Link>
        </p>
      </Card>
    </PageShell>
  )
}
