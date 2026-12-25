import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Image as ImageIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips, SearchBox } from '@/components/Filters'
import { CardGrid, PageShell, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { useShowMore } from '@/hooks/useShowMore'
import { useVegetableName } from '@/hooks/useVegetableName'
import { toApiError } from '@/lib/api'
import { fmtDate, fmtTime } from '@/lib/dates'
import { complaintsApi, type Complaint } from '../api'
import { useComplaints, useResolveComplaint } from '../hooks'

type Filter = 'OPEN' | 'ALL'

export default function StaffComplaintsPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<Filter>('OPEN')
  const [search, setSearch] = useState('')
  const list = useComplaints(filter === 'OPEN' ? 'OPEN' : undefined)

  const words = search.trim().toLowerCase()
  const found = (list.data ?? []).filter(
    (c) =>
      !words ||
      [String(c.orderId), c.customerName, c.customerPhone].some((text) =>
        text?.toLowerCase().includes(words),
      ),
  )
  const more = useShowMore(found, 18, `${filter}|${words}`)

  return (
    <PageShell>
      <PageHeader
        title={t('nav.complaints')}
        count={list.data?.length}
        breadcrumbs={[{ label: t('nav.complaints') }]}
      />
      <StickyBar
        search={
          <SearchBox value={search} onChange={setSearch} placeholder={t('complaints.search')} />
        }
      >
        <FilterChips<Filter>
          label={t('complaints.filter')}
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'OPEN', label: t('complaints.status.OPEN') },
            { value: 'ALL', label: t('complaints.all') },
          ]}
        />
      </StickyBar>
      {list.isError ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : !list.data ? (
        <ListSkeleton rows={4} />
      ) : found.length === 0 ? (
        <EmptyState title={words ? t('common.noResults') : t('complaints.none')} />
      ) : (
        <>
          <CardGrid min="22rem">
            {more.visible.map((c) => (
              <ComplaintCard key={c.id} complaint={c} />
            ))}
          </CardGrid>
          <LoadMore
            shown={more.shown}
            total={more.total}
            hasMore={more.hasMore}
            onMore={more.showMore}
          />
        </>
      )}
    </PageShell>
  )
}

function ComplaintCard({ complaint: c }: { complaint: Complaint }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const { approve, reject } = useResolveComplaint()
  const [photo, setPhoto] = useState<string | null>(null)
  const [amount, setAmount] = useState(String(c.requestedAmount))
  const [upiRef, setUpiRef] = useState('')
  const [note, setNote] = useState('')

  const fail = (err: unknown) => toast.error(toApiError(err).message)
  const showPhoto = () => complaintsApi.shopPhotoUrl(c.id).then(setPhoto).catch(fail)

  return (
    <Card className="flex flex-col gap-3 p-4 text-sm" data-testid={`complaint-${c.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-base font-extrabold">
          {t('complaints.orderNo', { id: c.orderId })}
        </h2>
        <Badge
          variant={
            c.status === 'OPEN' ? 'warning' : c.status === 'APPROVED' ? 'success' : 'secondary'
          }
        >
          {t(`complaints.status.${c.status}`)}
        </Badge>
      </div>
      <p className="text-muted-foreground text-xs">
        {c.customerName} · {c.customerPhone} · {fmtDate(c.createdAt)} {fmtTime(c.createdAt)}
      </p>
      <ul className="divide-border/70 divide-y">
        {c.items.map((i) => (
          <li key={i.vegetableId} className="flex items-baseline justify-between gap-3 py-1.5">
            <span className="min-w-0 break-words">{name({ nameEn: i.vegetable })}</span>
            <MoneyDisplay value={i.lineTotal} className="shrink-0 font-semibold" />
          </li>
        ))}
      </ul>
      <p className="bg-surface-subtle rounded-lg px-3 py-2 break-words whitespace-pre-wrap">
        {c.description}
      </p>
      {photo ? (
        <img
          src={photo}
          alt={t('complaints.photoAlt', { id: c.orderId })}
          className="max-h-80 w-full rounded-lg object-contain"
        />
      ) : (
        <Button size="sm" variant="outline" className="touch-target self-start" onClick={showPhoto}>
          <ImageIcon aria-hidden />
          {t('complaints.viewPhoto')}
        </Button>
      )}

      {c.status !== 'OPEN' ? (
        <p className="text-muted-foreground mt-auto border-t pt-3">
          {c.status === 'APPROVED' && c.approvedAmount != null && (
            <>
              {t(
                c.refundMethod === 'RAZORPAY' ? 'complaints.refundOnline' : 'complaints.refundUpi',
              )}{' '}
              <MoneyDisplay value={c.approvedAmount} />
              {c.upiReference ? ` · ${c.upiReference}` : ''}
              {' · '}
            </>
          )}
          {c.resolutionNote}
        </p>
      ) : (
        <div className="mt-auto space-y-2 border-t pt-3">
          <p className="text-muted-foreground text-xs">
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
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              className="touch-target"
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
              className="touch-target"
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
