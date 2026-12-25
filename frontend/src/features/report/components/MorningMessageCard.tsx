import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Sunrise } from 'lucide-react'
import { AiMark } from '@/components/AiMark'
import { Panel } from '@/components/Panel'
import { useMorningMessage } from '@/features/assistant/hooks'
import type { MorningItem } from '@/features/assistant/types'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtTime } from '@/lib/dates'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { dec, formatMoney, formatPrice } from '@/lib/money'

/**
 * The owner's morning message: what to buy, what may spoil, what is priced below cost and the cash with riders.
 * The numbers come from our own reports; the sentences above them, when there are any, are written by the AI.
 */
export function MorningMessageCard() {
  const { t, i18n } = useTranslation()
  const { name } = useVegetableName()
  const query = useMorningMessage(i18n.resolvedLanguage ?? i18n.language ?? 'en')
  if (!query.data?.facts) return null
  const { facts: f, text } = query.data

  const withMore = (parts: string[], count: number) =>
    [
      ...parts,
      ...(count > parts.length ? [t('morning.more', { count: count - parts.length })] : []),
    ].join(', ')
  const items = (list: MorningItem[]) =>
    list.map((i) => `${name(i)} ${formatQtyWithUnit(i.qty, i.unit, t)}`)

  return (
    <Panel
      title={t('morning.title')}
      icon={<Sunrise className="text-primary" aria-hidden />}
      description={t('morning.asOf', { time: fmtTime(`${f.madeAt}+05:30`) })}
      data-testid="morning-message"
    >
      {text && (
        <div className="bg-surface-subtle flex gap-2.5 rounded-lg p-3" data-testid="morning-text">
          <AiMark size="sm" className="mt-0.5" />
          <p className="min-w-0 text-sm leading-relaxed break-words whitespace-pre-line">{text}</p>
        </div>
      )}
      <dl className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        <Fact
          to="/staff/buy-list"
          label={t('morning.buy')}
          value={f.buyCount > 0 ? t('morning.items', { count: f.buyCount }) : t('morning.nothing')}
        >
          {f.buyCount > 0 &&
            `${t('morning.about', { amount: formatMoney(f.buyTotal) })} · ${withMore(items(f.buy), f.buyCount)}`}
        </Fact>
        <Fact
          to="/staff/pricing"
          label={t('morning.spoil')}
          value={
            f.spoilCount > 0 ? t('morning.items', { count: f.spoilCount }) : t('morning.nothing')
          }
        >
          {f.spoilCount > 0 && withMore(items(f.maySpoil), f.spoilCount)}
        </Fact>
        <Fact
          to="/staff/pricing"
          label={t('morning.belowCost')}
          value={
            f.belowCostCount > 0
              ? t('morning.items', { count: f.belowCostCount })
              : t('morning.nothing')
          }
        >
          {f.belowCostCount > 0 &&
            withMore(
              f.belowCost.map((p) =>
                t('morning.priceUnderCost', {
                  name: name(p),
                  price: formatPrice(p.price),
                  cost: formatPrice(p.cost),
                }),
              ),
              f.belowCostCount,
            )}
        </Fact>
        <Fact
          to="/staff/riders"
          label={t('morning.riderCash')}
          value={dec(f.riderCash).gt(0) ? formatMoney(f.riderCash) : t('morning.nothing')}
        />
      </dl>
    </Panel>
  )
}

function Fact({
  to,
  label,
  value,
  children,
}: {
  to: string
  label: string
  value: string
  children?: ReactNode
}) {
  return (
    <Link
      to={to}
      className="hover:bg-secondary hover:border-primary/40 block min-w-0 rounded-lg border p-2.5 transition-colors"
    >
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd>
        <span className="money-num font-display text-base font-bold">{value}</span>
        {children && <span className="mt-0.5 block text-sm break-words">{children}</span>}
      </dd>
    </Link>
  )
}
