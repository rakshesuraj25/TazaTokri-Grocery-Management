import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/dates'
import { complaintsApi, type Complaint, type ComplaintStatus } from '../api'
import { useComplaints, useResolveComplaint } from '../hooks'

export default function StaffComplaintsPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<ComplaintStatus | undefined>('OPEN')
  const list = useComplaints(filter)

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-5">
      <PageHeader title={t('nav.complaints')} breadcrumbs={[{ label: t('nav.complaints') }]} />
      <div className="flex gap-2" role="group" aria-label={t('complaints.filter')}>
        {(['OPEN', undefined] as const).map((f) => (
          <Button
            key={f ?? 'ALL'}
            size="sm"
            variant={filter === f ? 'default' : 'outline'}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f ? t('complaints.status.OPEN') : t('complaints.all')}
          </Button>
        ))}
      </div>
      {list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : list.data && list.data.length === 0 ? (
        <EmptyState title={t('complaints.none')} />
      ) : (
        list.data?.map((c) => <ComplaintCard key={c.id} complaint={c} />)
      )}
    </div>
  )
}

function ComplaintCard({ complaint: c }: { complaint: Complaint }) {
  const { t } = useTranslation()
  const { approve, reject } = useResolveComplaint()
  const [photo, setPhoto] = useState<string | null>(null)
  const [amount, setAmount] = useState(String(c.requestedAmount))
  const [upiRef, setUpiRef] = useState('')
  const [note, setNote] = useState('')

  const fail = (err: unknown) => toast.error(toApiError(err).message)
  const showPhoto = () => complaintsApi.shopPhotoUrl(c.id).then(setPhoto).catch(fail)

  return (
    <Card className="space-y-3 p-4 text-sm" data-testid={`complaint-${c.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-extrabold">
          {t('complaints.orderNo', { id: c.orderId })}
        </h2>
        <Badge variant={c.status === 'OPEN' ? 'warning' : c.status === 'APPROVED' ? 'success' : 'secondary'}>
          {t(`complaints.status.${c.status}`)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {c.customerName} · {c.customerPhone} · {fmtDate(c.createdAt)} {fmtTime(c.createdAt)}
      </p>
      <ul className="list-disc pl-5">
        {c.items.map((i) => (
          <li key={i.vegetableId}>
            {i.vegetable} · <MoneyDisplay value={i.lineTotal} />
          </li>
        ))}
      </ul>
      <p className="whitespace-pre-wrap">{c.description}</p>
      {photo ? (
        <img src={photo} alt={t('complaints.photoAlt', { id: c.orderId })} className="max-h-80 rounded-lg" />
      ) : (
        <Button size="sm" variant="outline" onClick={showPhoto}>
          {t('complaints.viewPhoto')}
        </Button>
      )}

      {c.status !== 'OPEN' ? (
        <p className="text-muted-foreground">
          {c.status === 'APPROVED' && c.approvedAmount != null && (
            <>
              {t(c.refundMethod === 'RAZORPAY' ? 'complaints.refundOnline' : 'complaints.refundUpi')}{' '}
              <MoneyDisplay value={c.approvedAmount} />
              {c.upiReference ? ` · ${c.upiReference}` : ''}
              {' · '}
            </>
          )}
          {c.resolutionNote}
        </p>
      ) : (
        <div className="space-y-2 border-t pt-3">
          <p className="text-xs">
            {c.paidOnline ? t('complaints.onlineHint') : t('complaints.upiHint')}
          </p>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label={t('complaints.amount')}
              placeholder={t('complaints.amount')}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-32"
            />
            {!c.paidOnline && (
              <Input
                aria-label={t('complaints.upiReference')}
                placeholder={t('complaints.upiReference')}
                value={upiRef}
                onChange={(e) => setUpiRef(e.target.value)}
                className="w-48"
              />
            )}
            <Input
              aria-label={t('complaints.note')}
              placeholder={t('complaints.note')}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="min-w-40 flex-1"
            />
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              loading={approve.isPending}
              onClick={() =>
                approve.mutate(
                  { id: c.id, amount, upiReference: upiRef || undefined, note: note || undefined },
                  { onSuccess: () => toast.success(t('complaints.approved')), onError: fail },
                )
              }
            >
              {t('complaints.approve')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={reject.isPending}
              onClick={() =>
                reject.mutate(
                  { id: c.id, note },
                  { onSuccess: () => toast.success(t('complaints.rejected')), onError: fail },
                )
              }
            >
              {t('complaints.reject')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}
