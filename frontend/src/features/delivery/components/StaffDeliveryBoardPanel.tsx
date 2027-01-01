import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapPin, Phone, RotateCcw, ShieldCheck, UserCheck, UserX } from 'lucide-react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { RoundBadge } from '@/components/RoundBadge'
import { hoursText } from '@/features/settings/deliveryDay'
import { CardGrid, StickyBar } from '@/components/layout/PageShell'
import { LoadMore } from '@/components/LoadMore'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useShowMore } from '@/hooks/useShowMore'
import { formatAddressWithPincode } from '@/lib/address'
import { toApiError } from '@/lib/api'
import {
  translateDeliveryStatus,
  translatePaymentMethod,
  translatePaymentStatus,
} from '@/lib/i18nFormatters'
import { useReturnDeliveryToStore, useStaffDeliveryBoard, useUnassignDelivery } from '../hooks'
import type { GroupBucket, StaffDeliveryOrderItem } from '../types'
import { ApproveWithoutCode } from './ApproveWithoutCode'
import { SeeBagPhoto } from './BagPhoto'

interface StaffDeliveryBoardPanelProps {
  date?: string
  /** Every order that is not delivered yet, instead of one day. */
  open?: boolean
  onRequestAssign: (orderId: number | string) => void
}

const STAGES = [
  'ALL',
  'READY_FOR_DELIVERY',
  'ASSIGNED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'FAILED',
  'RETURNED_TO_STORE',
  'CANCELLED',
] as const
type Stage = (typeof STAGES)[number]

const NO_RIDER = 'UNASSIGNED'
const riderKey = (item: StaffDeliveryOrderItem) =>
  item.assignedDeliveryUserId === null ? NO_RIDER : String(item.assignedDeliveryUserId)

/** All deliveries of one day, to plan who takes which area. The whole day is loaded once; filters are instant. */
export function StaffDeliveryBoardPanel({
  date,
  open,
  onRequestAssign,
}: StaffDeliveryBoardPanelProps) {
  const { t } = useTranslation()
  const [stage, setStage] = useState<Stage>('ALL')
  const [pincode, setPincode] = useState('')
  const [locality, setLocality] = useState('')
  const [rider, setRider] = useState('')
  const [round, setRound] = useState('')

  const boardQuery = useStaffDeliveryBoard(open ? { open } : { date })
  const board = boardQuery.data
  const orders = useMemo(() => board?.orders ?? [], [board])

  const filtered = useMemo(
    () =>
      orders.filter(
        (item) =>
          (stage === 'ALL' || item.deliveryStage === stage) &&
          (!pincode || item.deliveryPincode === pincode) &&
          (!locality || item.locality === locality) &&
          (!rider || riderKey(item) === rider) &&
          (!round || item.deliveryFrom === round),
      ),
    [orders, stage, pincode, locality, rider, round],
  )
  const list = useShowMore(
    filtered,
    18,
    `${open ? 'open' : date}|${stage}|${pincode}|${locality}|${rider}|${round}`,
  )
  const hasFilter = stage !== 'ALL' || Boolean(pincode || locality || rider || round)
  const clearFilters = () => {
    setStage('ALL')
    setPincode('')
    setLocality('')
    setRider('')
    setRound('')
  }

  const rounds: GroupBucket[] = []
  for (const { deliveryFrom, deliveryTo, deliveryStage } of orders) {
    if (!deliveryFrom || deliveryStage === 'CANCELLED') continue
    const known = rounds.find((one) => one.groupKey === deliveryFrom)
    if (known) known.orderCount++
    else
      rounds.push({
        groupKey: deliveryFrom,
        label: hoursText(deliveryFrom, deliveryTo, t),
        orderCount: 1,
      })
  }
  rounds.sort((a, b) => a.groupKey.localeCompare(b.groupKey))

  return (
    <div data-testid="staff-delivery-board-panel" className="space-y-4">
      <StickyBar>
        <FilterChips
          label={t('common.status')}
          value={stage}
          onChange={setStage}
          className="xl:flex-1"
          options={STAGES.map((value) => ({
            value,
            label: value === 'ALL' ? t('common.all') : t(`delivery.stage.${value}`),
            count:
              value === 'ALL'
                ? orders.length
                : orders.filter((o) => o.deliveryStage === value).length,
          }))}
        />
        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="shrink-0"
            onClick={clearFilters}
          >
            {t('common.resetFilters')}
          </Button>
        )}
      </StickyBar>

      {boardQuery.isLoading ? (
        <CardGrid min="22rem">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-48 rounded-xl" />
          ))}
        </CardGrid>
      ) : boardQuery.isError ? (
        <ErrorState onRetry={() => void boardQuery.refetch()} />
      ) : (
        <>
          {board && (board.byPincode.length > 0 || board.byAssignee.length > 0) && (
            <Card className="space-y-3 p-4">
              <p className="text-muted-foreground text-sm">{t('delivery.board.hint')}</p>
              {rounds.length > 0 && (
                <Group
                  title={t('delivery.groupByHours')}
                  groups={rounds}
                  value={round}
                  onChange={setRound}
                />
              )}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Group
                  title={t('delivery.groupByPincode')}
                  groups={board.byPincode}
                  value={pincode}
                  onChange={setPincode}
                />
                <Group
                  title={t('delivery.groupByLocality')}
                  groups={board.byLocality}
                  value={locality}
                  onChange={setLocality}
                />
                <Group
                  title={t('delivery.groupByPerson')}
                  groups={board.byAssignee.map((g) =>
                    g.groupKey === NO_RIDER ? { ...g, label: t('delivery.status.UNASSIGNED') } : g,
                  )}
                  value={rider}
                  onChange={setRider}
                />
              </div>
            </Card>
          )}

          {filtered.length === 0 ? (
            <EmptyState
              title={t('delivery.noBoardOrders')}
              actionLabel={hasFilter ? t('common.resetFilters') : undefined}
              onAction={clearFilters}
            />
          ) : (
            <>
              <CardGrid min="22rem">
                {list.visible.map((item) => (
                  <BoardCard
                    key={String(item.orderId)}
                    item={item}
                    onRequestAssign={onRequestAssign}
                  />
                ))}
              </CardGrid>
              <LoadMore
                shown={list.shown}
                total={list.total}
                hasMore={list.hasMore}
                onMore={list.showMore}
              />
            </>
          )}
        </>
      )}
    </div>
  )
}

/** One way to split the day (by area or by person). Pressing the chosen one again shows everything. */
function Group({
  title,
  groups,
  value,
  onChange,
}: {
  title: string
  groups: GroupBucket[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-muted-foreground mb-1.5 text-xs font-semibold">{title}</h3>
      <FilterChips
        label={title}
        value={value}
        onChange={(next) => onChange(next === value ? '' : next)}
        className="flex-wrap"
        options={groups.map((g) => ({ value: g.groupKey, label: g.label, count: g.orderCount }))}
      />
    </div>
  )
}

function BoardCard({
  item,
  onRequestAssign,
}: {
  item: StaffDeliveryOrderItem
  onRequestAssign: (orderId: number | string) => void
}) {
  const { t } = useTranslation()
  const returnToStore = useReturnDeliveryToStore()
  const unassignDelivery = useUnassignDelivery()

  const canAssign = item.orderStatus === 'PACKED' || item.orderStatus === 'OUT_FOR_DELIVERY'
  const canUnassign =
    Boolean(item.assignedDeliveryUserId) &&
    (item.deliveryStage === 'ASSIGNED' || item.deliveryStage === 'OUT_FOR_DELIVERY')
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${item.deliveryAddress} ${item.deliveryPincode}`,
  )}`

  const handleUnassign = () => {
    unassignDelivery.mutate(
      { orderId: item.orderId, note: 'Unassigned by staff' },
      {
        onSuccess: () => toast.success(t('delivery.board.unassignedToast')),
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  const handleReturnToStore = () => {
    returnToStore.mutate(
      { orderId: item.orderId, note: 'Failed delivery package returned to store' },
      {
        onSuccess: () => toast.success(t('delivery.returnedToStoreToast')),
        onError: (err) => toast.error(toApiError(err).message),
      },
    )
  }

  return (
    <Card className="flex flex-col gap-3 p-4 text-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          <h3 className="font-display text-lg leading-none font-bold">#{item.orderId}</h3>
          <Badge variant="outline">{translateDeliveryStatus(item.deliveryStage, t)}</Badge>
        </div>
        <MoneyDisplay
          value={item.orderAmount}
          className="font-display text-primary shrink-0 text-lg leading-none font-extrabold"
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant={item.paymentStatus === 'PAID' ? 'success' : 'warning'}>
          {translatePaymentMethod(item.paymentMethod, t)} •{' '}
          {translatePaymentStatus(item.paymentStatus, t)}
        </Badge>
        <RoundBadge
          from={item.deliveryFrom}
          to={item.deliveryTo}
          day={item.deliveryDate}
          isOpen={!['DELIVERED', 'CANCELLED'].includes(item.orderStatus)}
        />
        {item.otpVerified && (
          <Badge variant="success" className="gap-1">
            <ShieldCheck className="size-3" aria-hidden />
            {item.otpVerificationMethod === 'MANUAL_OVERRIDE'
              ? t('delivery.board.manualOverride')
              : t('delivery.otpVerifiedBadge')}
          </Badge>
        )}
        {item.latestProofEvidenceId != null && (
          <SeeBagPhoto orderId={item.orderId} evidenceId={item.latestProofEvidenceId} />
        )}
      </div>

      <div className="space-y-1">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold">
          {item.customerName}
          {item.customerPhone && (
            <a
              href={`tel:${item.customerPhone}`}
              className="text-primary inline-flex items-center gap-1 font-medium hover:underline pointer-coarse:min-h-11"
            >
              <Phone className="size-3.5" aria-hidden />
              {item.customerPhone}
            </a>
          )}
        </p>
        <p className="text-muted-foreground break-words">
          {formatAddressWithPincode(item.deliveryAddress, item.deliveryPincode)}
        </p>
        <a
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary inline-flex items-center gap-1 font-medium hover:underline pointer-coarse:min-h-11"
        >
          <MapPin className="size-3.5" aria-hidden />
          {t('delivery.openMaps')}
        </a>
        {item.deliveryInstructions && (
          <p className="font-medium break-words">
            {t('delivery.board.note', { text: item.deliveryInstructions })}
          </p>
        )}
        {item.failureReason && (
          <p className="text-destructive font-medium break-words">
            {t('delivery.board.reason', { text: item.failureReason })}
          </p>
        )}
      </div>

      <div className="border-border/70 mt-auto flex flex-wrap items-center gap-2 border-t pt-3">
        <span className="text-muted-foreground mr-auto text-xs">
          {item.assignedDeliveryUserName
            ? t('delivery.board.assignedTo', { name: item.assignedDeliveryUserName })
            : t('delivery.status.UNASSIGNED')}
        </span>
        {item.deliveryStage === 'ASSIGNED' && (
          <p className="text-muted-foreground order-last basis-full text-sm">
            {t('delivery.waitingForStart')}
          </p>
        )}
        {canUnassign && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            loading={unassignDelivery.isPending}
            onClick={handleUnassign}
          >
            <UserX aria-hidden />
            {t('delivery.board.unassign')}
          </Button>
        )}
        {canAssign && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onRequestAssign(item.orderId)}
          >
            <UserCheck aria-hidden />
            {item.assignedDeliveryUserId ? t('delivery.reassignBtn') : t('staff.orders.assign')}
          </Button>
        )}
        {item.deliveryStage === 'OUT_FOR_DELIVERY' && !item.otpVerified && (
          <ApproveWithoutCode orderId={item.orderId} />
        )}
        {item.attemptStatus === 'FAILED' && (
          <Button
            type="button"
            size="sm"
            variant="secondary"
            loading={returnToStore.isPending}
            onClick={handleReturnToStore}
          >
            <RotateCcw aria-hidden />
            {t('delivery.returnToStoreBtn')}
          </Button>
        )}
      </div>
    </Card>
  )
}
