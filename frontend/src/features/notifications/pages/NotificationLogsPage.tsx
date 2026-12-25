import { useMemo, useState } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCircle2, MessageCircle, RefreshCw, RotateCcw } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { TableSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { toApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/dates'
import { nextPageOf } from '@/lib/paging'
import { ownerNotificationsApi } from '../ownerApi'
import type { NotificationStatus } from '../types'

/** The server sends the messages in parts of this size (NotificationService.LOGS_PER_PAGE). */
const PAGE_SIZE = 50

const LANGUAGE_NAMES: Record<string, string> = { EN: 'English', MR: 'मराठी', HI: 'हिंदी' }

export default function NotificationLogsPage() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [status, setStatus] = useState<NotificationStatus | 'ALL'>('ALL')

  const providerQuery = useQuery({
    queryKey: ['owner', 'notifications', 'status'],
    queryFn: () => ownerNotificationsApi.getStatus(),
  })
  const provider = providerQuery.data

  const logsQuery = useInfiniteQuery({
    queryKey: ['owner', 'notifications', 'logs', status],
    queryFn: ({ pageParam }) =>
      ownerNotificationsApi.getLogs(status === 'ALL' ? undefined : status, pageParam),
    initialPageParam: 0,
    getNextPageParam: nextPageOf(PAGE_SIZE),
  })
  const logs = useMemo(() => logsQuery.data?.pages.flat() ?? [], [logsQuery.data])

  const retryMutation = useMutation({
    mutationFn: (logId: number) => ownerNotificationsApi.retry(logId),
    onSuccess: () => {
      toast.success(t('notifications.retriedToast'))
      void qc.invalidateQueries({ queryKey: ['owner', 'notifications', 'logs'] })
    },
    onError: (err) => toast.error(toApiError(err).message),
  })

  return (
    <PageShell>
      <PageHeader
        title={t('notifications.logTitle')}
        breadcrumbs={[{ label: t('staff.groups.team') }, { label: t('nav.notifications') }]}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={logsQuery.isFetching && !logsQuery.isFetchingNextPage}
            onClick={() => void logsQuery.refetch()}
          >
            <RefreshCw aria-hidden />
            {t('common.refresh')}
          </Button>
        }
      />

      {provider && (
        <Panel
          title={t('notifications.cloudApiTitle')}
          description={
            provider.cloudApiEnabled
              ? t('notifications.autoDispatchActive')
              : t('notifications.manualFallbackDesc')
          }
          icon={<MessageCircle className="text-primary" aria-hidden />}
          action={
            <Badge variant={provider.cloudApiEnabled ? 'success' : 'secondary'}>
              {provider.cloudApiEnabled
                ? t('notifications.cloudApiActiveBadge')
                : t('notifications.manualFallbackBadge')}
            </Badge>
          }
        >
          <p className="text-muted-foreground text-sm">
            {t('notifications.shopSupport', { phone: provider.shopSupportPhone })}
          </p>
        </Panel>
      )}

      <StickyBar>
        <FilterChips
          label={t('common.status')}
          value={status}
          onChange={setStatus}
          options={[
            { value: 'ALL', label: t('notifications.filterAll') },
            ...(
              ['SENT', 'FAILED', 'PREPARED', 'SKIPPED_NO_CONSENT', 'SKIPPED_DISABLED'] as const
            ).map((value) => ({
              value,
              label: t(`notifications.status.${value}`),
            })),
          ]}
        />
      </StickyBar>

      {logsQuery.isLoading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : logsQuery.isError && logs.length === 0 ? (
        <ErrorState onRetry={() => void logsQuery.refetch()} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<Bell className="size-7" aria-hidden />}
          title={t('notifications.emptyTitle')}
          description={t('notifications.emptyDesc')}
        />
      ) : (
        <>
          <DataTable compact stacked belowStickyBar aria-label={t('notifications.logTitle')}>
            <thead>
              <tr>
                <th className="text-left">{t('notifications.colOrder')}</th>
                <th className="text-left">{t('notifications.colEvent')}</th>
                <th className="text-left">{t('notifications.colStatus')}</th>
                <th className="text-left">{t('notifications.colChannel')}</th>
                <th className="text-left">{t('notifications.colTime')}</th>
                <th className="text-left">{t('notifications.colDetails')}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((row) => {
                const canRetry =
                  row.status === 'FAILED' &&
                  row.channel === 'WHATSAPP_CLOUD_API' &&
                  provider?.cloudApiEnabled
                return (
                  <tr key={row.id}>
                    <td className="font-semibold">#{row.orderId}</td>
                    <td>
                      {t(`notifications.eventType.${row.eventType}`, {
                        defaultValue: row.eventType,
                      })}
                    </td>
                    <td data-main="">
                      <Badge
                        variant={
                          row.status === 'SENT'
                            ? 'success'
                            : row.status === 'FAILED'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {row.status === 'SENT' && <CheckCircle2 className="size-3" aria-hidden />}
                        {t(`notifications.status.${row.status}`)}
                      </Badge>
                    </td>
                    <td className="text-muted-foreground">
                      {t(`notifications.channel.${row.channel}`, { defaultValue: row.channel })} ·{' '}
                      {LANGUAGE_NAMES[row.language] ?? row.language}
                    </td>
                    <td className="text-muted-foreground whitespace-nowrap">
                      {fmtDateTime(row.createdAt)}
                    </td>
                    <td data-wide="">
                      {(row.errorDetail || canRetry) && (
                        <span className="flex flex-wrap items-center gap-2">
                          {row.errorDetail && (
                            <span className="text-destructive min-w-0 break-words">
                              {row.errorDetail}
                            </span>
                          )}
                          {canRetry && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              loading={
                                retryMutation.isPending && retryMutation.variables === row.id
                              }
                              onClick={() => retryMutation.mutate(row.id)}
                            >
                              <RotateCcw aria-hidden />
                              {t('notifications.retryBtn')}
                            </Button>
                          )}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </DataTable>
          <LoadMore
            shown={logs.length}
            hasMore={logsQuery.hasNextPage}
            onMore={() => void logsQuery.fetchNextPage()}
            loading={logsQuery.isFetchingNextPage}
            failed={logsQuery.isFetchNextPageError}
          />
        </>
      )}
    </PageShell>
  )
}
