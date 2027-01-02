import { useTranslation } from 'react-i18next'
import { History } from 'lucide-react'
import { ErrorState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { LoadMore } from '@/components/LoadMore'
import { useShowMore } from '@/hooks/useShowMore'
import { fmtDateTime } from '@/lib/dates'
import { useSettingChanges } from '../hooks'

/** Owner: who changed which setting, newest first. */
export function SettingHistoryCard() {
  const { t } = useTranslation()
  const changes = useSettingChanges()
  const list = useShowMore(changes.data ?? [], 5)

  const words = (value: string) =>
    value === 'true' || value === 'false'
      ? t(value === 'true' ? 'common.on' : 'common.off')
      : value || '–'

  return (
    <Panel
      title={t('settings.history.title')}
      description={t('settings.history.description')}
      icon={<History className="text-primary" aria-hidden />}
      data-testid="setting-history"
    >
      {changes.isPending ? (
        <ListSkeleton rows={2} />
      ) : changes.isError ? (
        <ErrorState onRetry={() => void changes.refetch()} />
      ) : changes.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('settings.history.empty')}</p>
      ) : (
        <>
          <ul className="divide-border/70 -my-2 divide-y">
            {list.visible.map((change, i) => (
              <li key={`${change.at}-${change.setting}-${i}`} className="py-2.5 text-sm">
                <p className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold">
                    {t(`settings.history.names.${change.setting}`, {
                      defaultValue: change.setting,
                    })}
                  </span>
                  <span className="money-num">
                    <span className="text-muted-foreground line-through">{words(change.from)}</span>{' '}
                    <b>{words(change.to)}</b>
                  </span>
                </p>
                <p className="text-muted-foreground text-xs">
                  {[change.by, fmtDateTime(change.at)].filter(Boolean).join(' · ')}
                </p>
              </li>
            ))}
          </ul>
          {list.hasMore && (
            <LoadMore shown={list.shown} total={list.total} hasMore onMore={list.showMore} />
          )}
        </>
      )}
    </Panel>
  )
}
