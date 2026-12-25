import { useTranslation } from 'react-i18next'
import { CalendarDays } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { FilterChips } from '@/components/Filters'
import { Panel } from '@/components/Panel'
import { useVegetableName } from '@/hooks/useVegetableName'
import { fmtDate } from '@/lib/dates'
import { FESTIVAL_EXTRAS, type FestivalExtra, type FestivalNote } from '../buyListApi'

interface FestivalPanelProps {
  festivals: FestivalNote[]
  extra: FestivalExtra
  onExtraChange: (extra: FestivalExtra) => void
}

/** Festivals and fasting days of the next days, and how much extra to buy for them. */
export function FestivalPanel({ festivals, extra, onExtraChange }: FestivalPanelProps) {
  const { t, i18n } = useTranslation()
  const { name } = useVegetableName()
  const lang = i18n.language === 'mr' || i18n.language === 'hi' ? i18n.language : 'en'
  // The percent only matters for vegetables without enough own sales from earlier festivals.
  const canChoose = festivals.some((f) => f.inList && f.items.length > f.learnedItems)

  return (
    <Panel
      title={t('buyList.festivalsTitle')}
      icon={<CalendarDays className="text-primary" aria-hidden />}
      data-testid="festival-panel"
    >
      <ul className="space-y-3">
        {festivals.map((f) => (
          <li key={f.key} className="text-sm" data-testid={`festival-${f.key}`}>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-semibold">{f.name[lang]}</span>
              <span className="text-muted-foreground">
                {f.from === f.to ? fmtDate(f.from) : `${fmtDate(f.from)} – ${fmtDate(f.to)}`}
              </span>
              {f.inList && <Badge variant="success">{t('buyList.festivalInList')}</Badge>}
            </div>
            <p className="text-muted-foreground mt-0.5">
              {f.items.length > 0
                ? t('buyList.festivalBuys', { items: f.items.map((i) => name(i)).join(', ') })
                : t('buyList.festivalNoItems')}
            </p>
            {f.learnedItems > 0 && (
              <p className="text-muted-foreground mt-0.5">
                {t('buyList.festivalLearned', { count: f.learnedItems })}
              </p>
            )}
          </li>
        ))}
      </ul>
      {canChoose && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className="text-sm font-medium">{t('buyList.festivalExtra')}</span>
          <FilterChips
            label={t('buyList.festivalExtra')}
            value={String(extra)}
            onChange={(percent) => onExtraChange(Number(percent) as FestivalExtra)}
            options={FESTIVAL_EXTRAS.map((percent) => ({
              value: String(percent),
              label: percent === 0 ? t('buyList.extra0') : t('buyList.extraPercent', { percent }),
              testId: `festival-extra-${percent}`,
            }))}
          />
        </div>
      )}
    </Panel>
  )
}
