import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { DataTable } from '@/components/DataTable'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterSelect } from '@/components/Filters'
import { FormMessage } from '@/components/FormMessage'
import { PageShell } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { StatGridSkeleton, TableSkeleton } from '@/components/Skeletons'
import { Stat, StatGrid } from '@/components/Stat'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useShowMore } from '@/hooks/useShowMore'
import { toApiError } from '@/lib/api'
import { fmtDateTime, fmtDayMonth, fmtTime } from '@/lib/dates'
import {
  backupApi,
  useBackupDashboard,
  useCreateBackup,
  useVerifyBackup,
  type BackupRecord,
  type BackupStatus,
  type BackupVerificationStatus,
  type RestoreReadinessResponse,
} from '../api'

type SortBy = 'NEWEST' | 'OLDEST' | 'LARGEST'

const STATUS_KEYS: Record<BackupStatus, string> = {
  COMPLETED: 'backups.completed',
  FAILED: 'backups.failed',
  PENDING: 'backups.pending',
}
const CHECK_KEYS: Record<BackupVerificationStatus, string> = {
  VERIFIED: 'backups.verified',
  FAILED: 'backups.failed',
  PENDING: 'backups.pending',
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export default function BackupsPage() {
  const { t } = useTranslation()
  const dashboard = useBackupDashboard()
  const createBackup = useCreateBackup()
  const verifyBackup = useVerifyBackup()

  const [notes, setNotes] = useState('')
  const [statusFilter, setStatusFilter] = useState<'ALL' | BackupStatus>('ALL')
  const [verifyFilter, setVerifyFilter] = useState<'ALL' | BackupVerificationStatus>('ALL')
  const [sortBy, setSortBy] = useState<SortBy>('NEWEST')
  const [readiness, setReadiness] = useState<RestoreReadinessResponse | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const history = useMemo(
    () =>
      (dashboard.data?.history ?? [])
        .filter(
          (b) =>
            (statusFilter === 'ALL' || b.status === statusFilter) &&
            (verifyFilter === 'ALL' || b.verificationStatus === verifyFilter),
        )
        .sort((a, b) => {
          if (sortBy === 'LARGEST') return b.fileSizeBytes - a.fileSizeBytes
          if (sortBy === 'OLDEST') return a.createdAt.localeCompare(b.createdAt)
          return b.createdAt.localeCompare(a.createdAt)
        }),
    [dashboard.data, statusFilter, verifyFilter, sortBy],
  )
  const list = useShowMore(history, 20, `${statusFilter}-${verifyFilter}-${sortBy}`)

  async function handleCreate() {
    setActionError(null)
    try {
      const created = await createBackup.mutateAsync(notes)
      toast.success(t('backups.createdToast', { size: formatBytes(created.fileSizeBytes) }))
      setNotes('')
    } catch (err) {
      setActionError(toApiError(err).message)
    }
  }

  async function handleVerify(b: BackupRecord) {
    try {
      const res = await verifyBackup.mutateAsync(b.backupId)
      if (res.verificationStatus === 'VERIFIED') toast.success(t('backups.verifiedToast'))
      else toast.error(res.verificationMessage || t('backups.verifyFailedToast'))
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function handleCheckReadiness(backupId: string) {
    try {
      setReadiness(await backupApi.getReadiness(backupId))
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  async function handleDownload(backupId: string) {
    try {
      await backupApi.downloadBackup(backupId)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('backups.downloadFailed'))
    }
  }

  const d = dashboard.data
  const latest = d?.latestBackup ?? null

  return (
    <PageShell>
      <PageHeader
        title={t('nav.backups')}
        breadcrumbs={[{ label: t('staff.groups.admin') }, { label: t('nav.backups') }]}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            loading={dashboard.isRefetching}
            onClick={() => void dashboard.refetch()}
          >
            <RefreshCw aria-hidden />
            {t('common.refresh')}
          </Button>
        }
      />

      {dashboard.isLoading ? (
        <>
          <StatGridSkeleton count={4} />
          <TableSkeleton rows={6} cols={5} />
        </>
      ) : dashboard.isError || !d ? (
        <ErrorState
          message={dashboard.error ? toApiError(dashboard.error).message : t('backups.loadFailed')}
          onRetry={() => void dashboard.refetch()}
        />
      ) : (
        <>
          <StatGrid>
            <Stat
              label={t('backups.totalBackups')}
              value={d.totalBackups}
              icon={<DatabaseBackup />}
            />
            <Stat
              label={t('backups.verifiedBackups')}
              value={d.verifiedBackups}
              icon={<ShieldCheck />}
              tone="positive"
            />
            <Stat
              label={t('backups.latestBackup')}
              value={latest ? fmtDayMonth(latest.createdAt) : t('backups.none')}
              hint={
                latest
                  ? `${fmtTime(latest.createdAt)} · ${t(STATUS_KEYS[latest.status])}`
                  : t('backups.createFirstHint')
              }
              icon={<CheckCircle2 />}
              tone={latest?.status === 'FAILED' ? 'danger' : 'neutral'}
            />
            <Stat
              label={t('backups.latestSizeCheck')}
              value={latest ? formatBytes(latest.fileSizeBytes) : '—'}
              hint={latest ? t(CHECK_KEYS[latest.verificationStatus]) : undefined}
              icon={<HardDrive />}
            />
          </StatGrid>

          <Panel
            title={t('backups.createTitle')}
            description={t('backups.createDesc')}
            icon={<DatabaseBackup className="text-primary" aria-hidden />}
          >
            <form
              className="flex flex-col gap-2 sm:flex-row"
              onSubmit={(e) => {
                e.preventDefault()
                void handleCreate()
              }}
            >
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                aria-label={t('backups.notePlaceholder')}
                placeholder={t('backups.notePlaceholder')}
                className="sm:max-w-md"
              />
              <Button type="submit" loading={createBackup.isPending}>
                <HardDrive aria-hidden />
                {t('backups.createBtn')}
              </Button>
            </form>
            <FormMessage tone="error">{actionError}</FormMessage>
          </Panel>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">{t('backups.historyTitle')}</h2>
              <div className="flex flex-wrap items-center gap-2">
                <FilterSelect
                  label={t('backups.filterStatusAria')}
                  value={statusFilter}
                  onChange={setStatusFilter}
                  options={[
                    { value: 'ALL', label: t('backups.allStatus') },
                    ...(['COMPLETED', 'FAILED', 'PENDING'] as const).map((value) => ({
                      value,
                      label: t(STATUS_KEYS[value]),
                    })),
                  ]}
                />
                <FilterSelect
                  label={t('backups.filterVerifyAria')}
                  value={verifyFilter}
                  onChange={setVerifyFilter}
                  options={[
                    { value: 'ALL', label: t('backups.allVerify') },
                    ...(['VERIFIED', 'FAILED', 'PENDING'] as const).map((value) => ({
                      value,
                      label: t(CHECK_KEYS[value]),
                    })),
                  ]}
                />
                <FilterSelect
                  label={t('backups.sortAria')}
                  value={sortBy}
                  onChange={setSortBy}
                  options={[
                    { value: 'NEWEST', label: t('backups.newestFirst') },
                    { value: 'OLDEST', label: t('backups.oldestFirst') },
                    { value: 'LARGEST', label: t('backups.largestSize') },
                  ]}
                />
              </div>
            </div>

            {history.length === 0 ? (
              <EmptyState
                compact
                title={t('backups.emptyTitle')}
                description={t('backups.emptyDesc')}
              />
            ) : (
              <>
                <DataTable compact stacked aria-label={t('backups.historyTitle')}>
                  <thead>
                    <tr>
                      <th className="text-left">{t('backups.colWhen')}</th>
                      <th className="text-right">{t('backups.colSize')}</th>
                      <th className="text-left">{t('common.status')}</th>
                      <th className="text-left">{t('backups.colCheck')}</th>
                      <th className="text-left">{t('backups.colNote')}</th>
                      <th className="text-right">
                        <span className="sr-only">{t('common.actions')}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.visible.map((b) => (
                      <tr key={b.backupId}>
                        <td>
                          <span className="block font-semibold">{fmtDateTime(b.createdAt)}</span>
                          <span className="text-muted-foreground block font-mono text-xs font-normal">
                            {b.backupId.slice(0, 8)}
                          </span>
                        </td>
                        <td data-main="" className="text-right font-semibold">
                          {formatBytes(b.fileSizeBytes)}
                        </td>
                        <td>
                          <Badge
                            variant={
                              b.status === 'COMPLETED'
                                ? 'success'
                                : b.status === 'FAILED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {t(STATUS_KEYS[b.status])}
                          </Badge>
                        </td>
                        <td>
                          <Badge
                            variant={
                              b.verificationStatus === 'VERIFIED'
                                ? 'success'
                                : b.verificationStatus === 'FAILED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {t(CHECK_KEYS[b.verificationStatus])}
                          </Badge>
                        </td>
                        <td data-wide="" className="text-muted-foreground max-w-80 break-words">
                          {b.notes}
                        </td>
                        <td data-wide="">
                          <span className="flex flex-wrap gap-2 md:justify-end">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              loading={
                                verifyBackup.isPending && verifyBackup.variables === b.backupId
                              }
                              onClick={() => void handleVerify(b)}
                            >
                              <ShieldCheck aria-hidden />
                              {t('backups.verifyBtn')}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void handleCheckReadiness(b.backupId)}
                            >
                              {t('backups.readinessBtn')}
                            </Button>
                            {b.status === 'COMPLETED' && b.verificationStatus === 'VERIFIED' && (
                              <Button
                                type="button"
                                size="sm"
                                onClick={() => void handleDownload(b.backupId)}
                              >
                                <Download aria-hidden />
                                {t('backups.downloadBtn')}
                              </Button>
                            )}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
                <LoadMore
                  shown={list.shown}
                  total={list.total}
                  hasMore={list.hasMore}
                  onMore={list.showMore}
                />
              </>
            )}
          </section>
        </>
      )}

      <Dialog open={Boolean(readiness)} onOpenChange={(open) => !open && setReadiness(null)}>
        <DialogContent>
          {readiness && (
            <>
              <DialogHeader>
                <DialogTitle>
                  {t('backups.readinessTitle', { id: readiness.backupId.slice(0, 8) })}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={readiness.valid ? 'success' : 'destructive'}>
                    {readiness.valid ? t('backups.readyBadge') : t('backups.notReadyBadge')}
                  </Badge>
                  <span className="text-muted-foreground">{readiness.compatibility}</span>
                </div>
                <p className="bg-turmeric-light text-turmeric-foreground flex items-start gap-2 rounded-lg p-3 font-medium">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>{readiness.warningMessage}</span>
                </p>
                <ul className="text-muted-foreground list-disc space-y-1 pl-5">
                  {readiness.prerequisites.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </PageShell>
  )
}
