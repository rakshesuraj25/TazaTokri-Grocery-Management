import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ClipboardList, FilePlus2, History, Receipt, RotateCcw, ShoppingBag } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageShell } from '@/components/layout/PageShell'
import { EstimatedAmount } from '@/components/MoneyDisplay'
import { PageHeader } from '@/components/PageHeader'
import { GreetingLine } from '@/features/auth/components/Greeting'
import { WaitingStrip } from '@/features/orders/components/WaitingStrip'
import { useVegetableName } from '@/hooks/useVegetableName'
import { dockBottom } from '@/lib/dock'
import { dec } from '@/lib/money'
import { useQuickSaleController } from '../useQuickSaleController'
import { QuickSaleCatalogPanel } from '../components/QuickSaleCatalogPanel'
import { QuickSaleBill } from '../components/QuickSaleBill'
import { ExactWeightKeypad } from '../components/ExactWeightKeypad'
import { SaleReceiptDialog } from '../components/SaleReceiptDialog'
import { OfflineBills } from '../components/OfflineBills'
import { RecentSalesTab } from '../components/RecentSalesTab'
import { AiQuickSaleAssistantDialog } from '../components/AiQuickSaleAssistantDialog'

export default function QuickSalePage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const ctrl = useQuickSaleController()
  const [aiDialogOpen, setAiDialogOpen] = useState(false)

  const syncedCount = ctrl.syncedLines.length
  const setMobileSheetOpen = ctrl.setMobileSheetOpen

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && syncedCount > 0) {
        e.preventDefault()
        if (window.matchMedia('(max-width: 1023px)').matches) {
          setMobileSheetOpen(true)
        } else {
          document.querySelector<HTMLButtonElement>('[data-testid="quick-sale-submit"]')?.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setMobileSheetOpen, syncedCount])

  return (
    <PageShell className="pb-36 lg:pb-4">
      <Tabs defaultValue="pos" className="space-y-2">
        <PageHeader
          eyebrow={<GreetingLine />}
          title={t('staff.sale.title')}
          tabs={
            <TabsList>
              <TabsTrigger value="pos">
                <ShoppingBag className="mr-1.5 size-4" aria-hidden />
                {t('staff.sale.cart')}
              </TabsTrigger>
              <TabsTrigger value="recent">
                <Receipt className="mr-1.5 size-4" aria-hidden />
                {t('staff.sale.recentSales')}
              </TabsTrigger>
            </TabsList>
          }
          actions={
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setAiDialogOpen(true)}
              >
                <ClipboardList className="text-primary" aria-hidden />
                {t('ai.quickSaleListBtn')}
              </Button>
              {ctrl.lastBill && ctrl.lastBill.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={ctrl.handleRepeatLastBill}
                >
                  <RotateCcw aria-hidden />
                  {t('staff.sale.repeatLastBill')}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => ctrl.setLastSalesDrawerOpen(true)}
              >
                <History aria-hidden />
                {t('staff.sale.lastSalesDrawer')}
              </Button>
              {/* Always shown (disabled while the bill is empty) so the vegetables below never jump on the first tap. */}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="max-sm:w-11 max-sm:px-0"
                onClick={ctrl.handleClear}
                disabled={ctrl.syncedLines.length === 0}
                aria-label={t('staff.sale.newSale')}
                title={t('staff.sale.newSale')}
              >
                <FilePlus2 aria-hidden />
                <span className="max-sm:hidden">{t('staff.sale.newSale')}</span>
              </Button>
            </>
          }
        />

        <WaitingStrip />
        <OfflineBills catalog={ctrl.serverList ?? []} />

        <TabsContent value="pos" className="mt-0">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
            <QuickSaleCatalogPanel
              search={ctrl.search}
              onSearchChange={ctrl.setSearch}
              category={ctrl.category}
              onCategoryChange={ctrl.setCategory}
              categories={ctrl.categories}
              isLoading={ctrl.catalog.isPending && !ctrl.items}
              isError={ctrl.catalog.isError && !ctrl.items}
              onRetry={() => void ctrl.catalog.refetch()}
              filtered={ctrl.filtered}
              syncedLines={ctrl.syncedLines}
              onAddQty={ctrl.handleAddQty}
            />

            <aside className="hidden pt-2 lg:block">
              <Card className="sticky top-[4.5rem] flex max-h-[calc(100dvh-5.5rem)] flex-col overflow-y-auto p-3.5">
                <QuickSaleBill
                  lines={ctrl.syncedLines}
                  paymentMethod={ctrl.paymentMethod}
                  onPaymentMethodChange={ctrl.setPaymentMethod}
                  onChangeQuantity={ctrl.handleChangeQty}
                  onOpenKeypad={(item, quantity) => ctrl.setKeypadTarget({ item, quantity })}
                  onRemoveLine={ctrl.handleRemoveLine}
                  onClear={ctrl.handleClear}
                  onSubmit={ctrl.handleSubmit}
                  isSubmitting={ctrl.isSubmitting}
                  errorMessage={ctrl.submitError}
                />
              </Card>
            </aside>
          </div>
        </TabsContent>

        <TabsContent value="recent">
          <RecentSalesTab
            onSelectSale={ctrl.setCompletedSale}
            onRepeatSale={ctrl.handleRepeatFromSale}
          />
        </TabsContent>
      </Tabs>

      {ctrl.syncedLines.length > 0 && (
        <div
          ref={dockBottom}
          data-making-bill
          className="bg-card fixed inset-x-0 bottom-[var(--tabbar,0px)] z-30 border-t p-3 shadow-lg md:pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden"
        >
          <Button
            size="xl"
            className="flex w-full items-center justify-between rounded-2xl"
            onClick={() => ctrl.setMobileSheetOpen(true)}
          >
            <span className="inline-flex items-center gap-2">
              <ShoppingBag className="size-5" />
              {t('staff.sale.itemsCount', { count: ctrl.syncedLines.length })}
            </span>
            <EstimatedAmount
              value={dec(ctrl.estimatedTotal).toFixed(2)}
              className="font-display text-base font-extrabold [&>span:last-child]:text-current [&>span:last-child]:opacity-90"
            />
          </Button>
        </div>
      )}

      <Sheet open={ctrl.mobileSheetOpen} onOpenChange={ctrl.setMobileSheetOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t('staff.sale.cart')}</SheetTitle>
          </SheetHeader>
          <div className="mt-2 pb-2">
            <QuickSaleBill
              lines={ctrl.syncedLines}
              paymentMethod={ctrl.paymentMethod}
              onPaymentMethodChange={ctrl.setPaymentMethod}
              onChangeQuantity={ctrl.handleChangeQty}
              onOpenKeypad={(item, quantity) => ctrl.setKeypadTarget({ item, quantity })}
              onRemoveLine={ctrl.handleRemoveLine}
              onClear={ctrl.handleClear}
              onSubmit={ctrl.handleSubmit}
              isSubmitting={ctrl.isSubmitting}
              errorMessage={ctrl.submitError}
            />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={ctrl.lastSalesDrawerOpen} onOpenChange={ctrl.setLastSalesDrawerOpen}>
        <SheetContent side="right" className="w-full max-w-md overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{t('staff.sale.recentSales')}</SheetTitle>
          </SheetHeader>
          <div className="mt-4">
            <RecentSalesTab
              onSelectSale={(sale) => {
                ctrl.setLastSalesDrawerOpen(false)
                ctrl.setCompletedSale(sale)
              }}
              onRepeatSale={ctrl.handleRepeatFromSale}
            />
          </div>
        </SheetContent>
      </Sheet>

      <ExactWeightKeypad
        open={Boolean(ctrl.keypadTarget)}
        itemName={ctrl.keypadTarget ? name(ctrl.keypadTarget.item) : ''}
        unitLabel={
          ctrl.keypadTarget
            ? t(`units.${ctrl.keypadTarget.item.baseUnit}`, {
                defaultValue: ctrl.keypadTarget.item.baseUnit,
              })
            : ''
        }
        initialValue={ctrl.keypadTarget?.quantity ?? ''}
        onOpenChange={(open) => !open && ctrl.setKeypadTarget(null)}
        onConfirm={(nextQty) => {
          if (ctrl.keypadTarget) ctrl.handleChangeQty(ctrl.keypadTarget.item.id, nextQty)
        }}
      />

      <SaleReceiptDialog sale={ctrl.completedSale} onClose={() => ctrl.setCompletedSale(null)} />

      <AiQuickSaleAssistantDialog
        open={aiDialogOpen}
        onOpenChange={setAiDialogOpen}
        catalog={ctrl.items ?? []}
        onLoadIntoBill={(items) => {
          for (const entry of items) {
            ctrl.handleAddQty(entry.item, entry.quantity)
          }
        }}
      />
    </PageShell>
  )
}
