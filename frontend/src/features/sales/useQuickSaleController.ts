import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useAuthStore } from '@/features/auth/store'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { matchesVegetableSearch } from '@/features/catalog/shopHelpers'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { isNotSoldYet } from '@/features/catalog/visibility'
import { useOnline } from '@/hooks/useOnline'
import { toApiError } from '@/lib/api'
import { createClientRef } from '@/lib/idempotency'
import { addMoney, dec, isPositive, mulMoney, sumMoney, toApiQty } from '@/lib/money'
import { currentBillOwner, loadBillDraft, saveBillDraft } from './billDraft'
import { useCreateSale } from './hooks'
import {
  isNoConnection,
  keepOfflineBill,
  loadCounterList,
  makeOfflineBill,
  offlineReceipt,
  saveCounterList,
  useOfflineBills,
  withoutWaiting,
} from './offlineBills'
import { canSellItem } from './quickSaleHelpers'
import type { BillLine } from './components/QuickSaleBill'
import type { SalePaymentMethod, SaleResponse } from './types'
import { rememberRecentItem } from './recentItems'

export function useQuickSaleController() {
  const { t } = useTranslation()
  const catalog = useStaffCatalog()
  const createSale = useCreateSale()
  const online = useOnline()
  const soldBy = useAuthStore((s) => s.user?.fullName ?? '')

  // The list of the server, or the one kept on this phone when the server cannot be reached.
  const waitingBills = useOfflineBills()
  const [keptList] = useState(loadCounterList)
  const serverList =
    catalog.data ?? (!online || catalog.isError ? (keptList ?? undefined) : undefined)
  const items = useMemo(
    () => (serverList ? withoutWaiting(serverList, waitingBills) : undefined),
    [serverList, waitingBills],
  )

  useEffect(() => {
    if (catalog.data) saveCounterList(catalog.data)
  }, [catalog.data])

  // Fixed while the screen is open: an expired login clears the user before we leave the page
  const [billOwner] = useState(currentBillOwner)
  const [draft] = useState(() => loadBillDraft(billOwner))

  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<string>('ALL')
  const [lines, setLines] = useState<BillLine[]>(draft?.lines ?? [])
  const [lastBill, setLastBill] = useState<BillLine[] | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<SalePaymentMethod>(
    draft?.paymentMethod ?? 'CASH',
  )
  // Idempotency key: generated ONCE per bill attempt, reused on retry, rotated ONLY on success
  const [clientRef, setClientRef] = useState<string>(
    () => draft?.clientRef ?? createClientRef(),
  )
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
  const [lastSalesDrawerOpen, setLastSalesDrawerOpen] = useState(false)
  const [keypadTarget, setKeypadTarget] = useState<BillLine | null>(null)
  const [completedSale, setCompletedSale] = useState<SaleResponse | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    saveBillDraft(billOwner, { lines, paymentMethod, clientRef })
  }, [billOwner, lines, paymentMethod, clientRef])

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const item of items ?? []) set.add(item.category)
    return ['ALL', ...Array.from(set)]
  }, [items])

  const filtered = useMemo(() => {
    return (items ?? []).filter((v) => {
      if (category !== 'ALL' && v.category !== category) return false
      // A name that was never sold here has no price and no stock: only a search shows it.
      if (!search.trim() && isNotSoldYet(v)) return false
      return matchesVegetableSearch(v, search)
    })
  }, [items, category, search])

  const syncedLines = useMemo(() => {
    if (!items) return lines
    const byId = new Map(items.map((item) => [String(item.id), item]))
    return lines.map((l) => {
      const fresh = byId.get(String(l.item.id))
      return fresh ? { ...l, item: fresh } : l
    })
  }, [lines, items])

  const estimatedTotal = useMemo(
    () => sumMoney(syncedLines.map((l) => mulMoney(l.item.pricePerUnit ?? 0, l.quantity))),
    [syncedLines],
  )

  const handleAddQty = useCallback((item: StaffCatalogItem, baseQty: string) => {
    setSubmitError(null)
    rememberRecentItem(item.id)
    setLines((prev) => {
      const existing = prev.find((l) => String(l.item.id) === String(item.id))
      if (existing) {
        const nextQty = toApiQty(addMoney(existing.quantity, baseQty))
        return prev.map((l) =>
          String(l.item.id) === String(item.id) ? { item, quantity: nextQty } : l,
        )
      }
      return [...prev, { item, quantity: toApiQty(baseQty) }]
    })
  }, [])

  const handleChangeQty = (vegId: string | number, nextQty: string) => {
    setSubmitError(null)
    setLines((prev) =>
      prev.map((l) => (String(l.item.id) === String(vegId) ? { ...l, quantity: nextQty } : l)),
    )
  }

  const handleRemoveLine = (vegId: string | number) => {
    setLines((prev) => prev.filter((l) => String(l.item.id) !== String(vegId)))
  }

  const handleClear = () => {
    setSubmitError(null)
    setLines([])
    setClientRef(createClientRef())
  }

  const handleSubmit = () => {
    if (createSale.isPending || submittingRef.current) return
    const validLines = syncedLines.filter((l) => isPositive(l.quantity))
    if (validLines.length === 0) return
    if (validLines.some((l) => !l.item.available || dec(l.quantity).gt(dec(l.item.stock)))) return
    submittingRef.current = true
    setSubmitError(null)

    const finish = (sale: SaleResponse) => {
      submittingRef.current = false
      setLastBill(validLines)
      setLines([])
      setClientRef(createClientRef())
      setMobileSheetOpen(false)
      setCompletedSale(sale)
    }
    // Same clientRef: if the server did save it and only its answer was lost, it is not billed twice.
    const keepHere = () => {
      const bill = makeOfflineBill({
        clientRef,
        paymentMethod,
        lines: validLines,
        userId: billOwner,
        soldBy,
      })
      if (!keepOfflineBill(bill)) {
        submittingRef.current = false
        setSubmitError(t('staff.offline.cannotKeep'))
        return
      }
      toast.success(t('staff.offline.kept'))
      finish(offlineReceipt(bill))
    }
    if (!online) {
      keepHere()
      return
    }

    createSale.mutate(
      {
        clientRef,
        paymentMethod,
        items: validLines.map((l) => ({
          vegetableId: l.item.id,
          quantity: toApiQty(l.quantity),
        })),
      },
      {
        onSuccess: (sale) => {
          toast.success(t('staff.sale.saleSuccess'))
          finish(sale)
        },
        onError: (err) => {
          const { status, message } = toApiError(err)
          if (isNoConnection(status)) {
            keepHere()
            return
          }
          submittingRef.current = false
          setSubmitError(message)
        },
      },
    )
  }

  const handleRepeatLastBill = () => {
    if (!lastBill?.length) return
    setSubmitError(null)
    setLines(lastBill)
    setClientRef(createClientRef())
  }

  const handleRepeatFromSale = (sale: SaleResponse) => {
    const byId = new Map((items ?? []).map((item) => [String(item.id), item]))
    const nextLines: BillLine[] = []
    for (const sItem of sale.items) {
      const catItem = byId.get(String(sItem.vegetableId))
      if (catItem && canSellItem(catItem)) {
        nextLines.push({ item: catItem, quantity: toApiQty(sItem.quantity) })
      }
    }
    if (nextLines.length === 0) {
      toast.info(t('common.noResults'))
      return
    }
    setSubmitError(null)
    setLines(nextLines)
    setClientRef(createClientRef())
    setLastSalesDrawerOpen(false)
    toast.success(t('staff.sale.billLoaded', { defaultValue: 'Loaded items into bill' }))
  }

  return {
    catalog,
    /** What can be sold now: the server's stock without the bills that still wait here. */
    items,
    /** The server's own numbers, to explain why a waiting bill was refused. */
    serverList,
    search,
    setSearch,
    category,
    setCategory,
    categories,
    filtered,
    syncedLines,
    lastBill,
    paymentMethod,
    setPaymentMethod,
    estimatedTotal,
    isSubmitting: createSale.isPending,
    submitError,
    mobileSheetOpen,
    setMobileSheetOpen,
    lastSalesDrawerOpen,
    setLastSalesDrawerOpen,
    keypadTarget,
    setKeypadTarget,
    completedSale,
    setCompletedSale,
    handleAddQty,
    handleChangeQty,
    handleRemoveLine,
    handleClear,
    handleSubmit,
    handleRepeatLastBill,
    handleRepeatFromSale,
  }
}
