import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
  Download,
  HardDrive,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageHeader } from '@/components/PageHeader'
import { Stat } from '@/components/Stat'
import { StatGridSkeleton } from '@/components/Skeletons'
import { toApiError } from '@/lib/api'
import { fmtDateTime } from '@/lib/dates'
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
  const [sortBy, setSortBy] = useState<'NEWEST' | 'OLDEST' | 'LARGEST'>('NEWEST')
  const [readiness, setReadiness] = useState<RestoreReadinessResponse | null>(null)
  const [readinessError, setReadinessError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filteredHistory = useMemo(() => {
    const items = dashboard.data?.history ?? []
    return items
      .filter((b) => {
        if (statusFilter !== 'ALL' && b.status !== statusFilter) return false
        if (verifyFilter !== 'ALL' && b.verificationStatus !== verifyFilter) return false
        return true
      })
      .sort((a, b) => {
        if (sortBy === 'LARGEST') return b.fileSizeBytes - a.fileSizeBytes
        if (sortBy === 'OLDEST') return a.createdAt.localeCompare(b.createdAt)
        return b.createdAt.localeCompare(a.createdAt)
      })
  }, [dashboard.data, statusFilter, verifyFilter, sortBy])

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
    setActionError(null)
    try {
      const res = await verifyBackup.mutateAsync(b.backupId)
      if (res.verificationStatus === 'VERIFIED') {
        toast.success(t('backups.verifiedToast'))
      } else {
        toast.error(res.verificationMessage || t('backups.verifyFailedToast'))
      }
    } catch (err) {
      setActionError(toApiError(err).message)
    }
  }

  async function handleCheckReadiness(backupId: string) {
    setReadinessError(null)
    try {
      const res = await backupApi.getReadiness(backupId)
      setReadiness(res)
    } catch (err) {
      setReadinessError(toApiError(err).message)
    }
  }

  async function handleDownload(backupId: string) {
    setActionError(null)
    try {
      await backupApi.downloadBackup(backupId)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : t('backups.downloadFailed'))
    }
  }

  const d = dashboard.data
  const latest = d?.latestBackup ?? null

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-5">
      <PageHeader
        title={t('backups.title')}
        breadcrumbs={[
          { label: t('overview.ownerBreadcrumb') },
          { label: t('nav.backups') },
        ]}
        actions={
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-full"
            onClick={() => void dashboard.refetch()}
          >
            <RefreshCw className="size-4" /> {t('common.refresh')}
          </Button>
        }
      />

      {dashboard.isLoading ? (
        <StatGridSkeleton count={4} />
      ) : dashboard.isError || !d ? (
        <ErrorState
          message={dashboard.error ? toApiError(dashboard.error).message : t('backups.loadFailed')}
          onRetry={() => void dashboard.refetch()}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label={t('backups.totalBackups')} value={d.totalBackups} />
            <Stat label={t('backups.verifiedBackups')} value={d.verifiedBackups} tone="positive" />
            <Stat
              label={t('backups.latestBackup')}
              value={latest ? fmtDateTime(latest.createdAt) : t('backups.none')}
              hint={
                latest
                  ? t('backups.statusHint', { status: latest.status })
                  : t('backups.createFirstHint')
              }
            />
            <Stat
              label={t('backups.latestSizeCheck')}
              value={latest ? formatBytes(latest.fileSizeBytes) : '—'}
              hint={
                latest ? t('backups.integrityHint', { status: latest.verificationStatus }) : undefined
              }
            />
          </div>

          <Card className="rounded-3xl border p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <h2 className="flex items-center gap-2 text-base font-bold">
                  <DatabaseBackup className="size-4" /> {t('backups.createTitle')}
                </h2>
                <p className="text-muted-foreground text-xs">{t('backups.createDesc')}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  aria-label={t('backups.notePlaceholder')}
                  placeholder={t('backups.notePlaceholder')}
                  className="w-60"
                />
                <Button
                  type="button"
                  className="rounded-full"
                  disabled={createBackup.isPending}
                  onClick={handleCreate}
                >
                  <HardDrive className="size-4" />
                  {createBackup.isPending ? t('backups.creatingBtn') : t('backups.createBtn')}
                </Button>
              </div>
            </div>
            {actionError && (
              <p role="alert" className="text-destructive mt-3 text-sm font-medium">
                {actionError}
              </p>
            )}
          </Card>

          {readinessError && (
            <p role="alert" className="text-destructive text-sm font-medium">
              {readinessError}
            </p>
          )}

          {readiness && (
            <Card className="border-amber-500/40 rounded-3xl border p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold">
                    <AlertTriangle className="size-4 text-amber-600" />
                    {t('backups.readinessTitle', { id: readiness.backupId.slice(0, 8) })}
                  </h3>
                  <p className="text-muted-foreground text-xs">{readiness.compatibility}</p>
                </div>
                <Badge variant={readiness.valid ? 'default' : 'destructive'}>
                  {readiness.valid ? t('backups.readyBadge') : t('backups.notReadyBadge')}
                </Badge>
              </div>
              <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-medium text-amber-900">
                {readiness.warningMessage}
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
                {readiness.prerequisites.map((req, idx) => (
                  <li key={idx}>{req}</li>
                ))}
              </ul>
            </Card>
          )}

          <Card className="rounded-3xl border">
            <CardHeader className="flex flex-wrap flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="text-base">{t('backups.historyTitle')}</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t('backups.filterStatusAria')}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'ALL' | BackupStatus)}
                  className="border-input bg-background h-9 rounded-full border px-3 text-xs"
                >
                  <option value="ALL">{t('backups.allStatus')}</option>
                  <option value="COMPLETED">{t('backups.completed')}</option>
                  <option value="FAILED">{t('backups.failed')}</option>
                  <option value="PENDING">{t('reports.pending')}</option>
                </select>
                <select
                  aria-label={t('backups.filterVerifyAria')}
                  value={verifyFilter}
                  onChange={(e) =>
                    setVerifyFilter(e.target.value as 'ALL' | BackupVerificationStatus)
                  }
                  className="border-input bg-background h-9 rounded-full border px-3 text-xs"
                >
                  <option value="ALL">{t('backups.allVerify')}</option>
                  <option value="VERIFIED">{t('backups.verified')}</option>
                  <option value="FAILED">{t('backups.failed')}</option>
                  <option value="PENDING">{t('reports.pending')}</option>
                </select>
                <select
                  aria-label={t('backups.sortAria')}
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'NEWEST' | 'OLDEST' | 'LARGEST')}
                  className="border-input bg-background h-9 rounded-full border px-3 text-xs"
                >
                  <option value="NEWEST">{t('backups.newestFirst')}</option>
                  <option value="OLDEST">{t('backups.oldestFirst')}</option>
                  <option value="LARGEST">{t('backups.largestSize')}</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {filteredHistory.length === 0 ? (
                <EmptyState
                  title={t('backups.emptyTitle')}
                  description={t('backups.emptyDesc')}
                />
              ) : (
                <div className="space-y-2.5">
                  {filteredHistory.map((b) => (
                    <div
                      key={b.backupId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-bold">{b.backupId.slice(0, 8)}</span>
                          <Badge variant={b.status === 'COMPLETED' ? 'default' : 'destructive'}>
                            {b.status}
                          </Badge>
                          <Badge
                            variant={
                              b.verificationStatus === 'VERIFIED' ? 'secondary' : 'destructive'
                            }
                          >
                            {b.verificationStatus === 'VERIFIED' && (
                              <CheckCircle2 className="mr-1 size-3" />
                            )}
                            {b.verificationStatus}
                          </Badge>
                          <Badge variant="outline">{b.backupType.replace('_', ' ')}</Badge>
                        </div>
                        <p className="text-muted-foreground">
                          {fmtDateTime(b.createdAt)} ·{' '}
                          {t('backups.sizeLabel', { size: formatBytes(b.fileSizeBytes) })}
                          {b.notes ? ` · ${b.notes}` : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-full text-xs"
                          onClick={() => handleVerify(b)}
                          disabled={verifyBackup.isPending}
                        >
                          <ShieldCheck className="size-3.5" /> {t('backups.verifyBtn')}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-full text-xs"
                          onClick={() => handleCheckReadiness(b.backupId)}
                        >
                          {t('backups.readinessBtn')}
                        </Button>
                        {b.status === 'COMPLETED' && b.verificationStatus === 'VERIFIED' && (
                          <Button
                            type="button"
                            size="sm"
                            className="h-8 rounded-full text-xs"
                            onClick={() => handleDownload(b.backupId)}
                          >
                            <Download className="size-3.5" /> {t('backups.downloadBtn')}
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
