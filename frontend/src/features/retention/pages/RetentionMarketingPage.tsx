import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { FilterSelect } from '@/components/Filters'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { addDaysIST, todayIST } from '@/lib/dates'
import { useOwnerPromos, type PromoOffer } from '../api'
import { CustomersTab } from '../components/CustomersTab'
import { OfferDialog } from '../components/OfferDialog'
import { OffersTab } from '../components/OffersTab'

type DatePreset = 'TODAY' | 'LAST_7' | 'LAST_30' | 'THIS_MONTH' | 'CUSTOM'

export default function RetentionMarketingPage() {
  const { t } = useTranslation()
  const today = useMemo(() => todayIST(), [])
  const [tab, setTab] = useState('customers')
  const [preset, setPreset] = useState<DatePreset>('LAST_30')
  const [fromDate, setFromDate] = useState(() => addDaysIST(today, -29))
  const [toDate, setToDate] = useState(today)
  const promos = useOwnerPromos()
  /** The offer being changed, 'new' for a new one, null when the form is closed. */
  const [editing, setEditing] = useState<PromoOffer | 'new' | null>(null)

  const handlePreset = (next: DatePreset) => {
    setPreset(next)
    if (next === 'CUSTOM') return
    const from = {
      TODAY: today,
      LAST_7: addDaysIST(today, -6),
      LAST_30: addDaysIST(today, -29),
      THIS_MONTH: `${today.slice(0, 7)}-01`,
    }
    setFromDate(from[next])
    setToDate(today)
  }

  return (
    <PageShell>
      <Tabs value={tab} onValueChange={setTab} className="space-y-4">
        <PageHeader
          title={t('nav.retentionPromos')}
          breadcrumbs={[{ label: t('staff.groups.team') }, { label: t('nav.retentionPromos') }]}
          tabs={
            <TabsList>
              <TabsTrigger value="customers">{t('retention.customersTab')}</TabsTrigger>
              <TabsTrigger value="offers">
                {t('retention.offersTab')}
                {promos.data && ` (${promos.data.length})`}
              </TabsTrigger>
            </TabsList>
          }
          actions={
            <>
              {tab === 'customers' && (
                <>
                  {preset === 'CUSTOM' && (
                    <>
                      <Input
                        type="date"
                        aria-label={t('reports.fromDate')}
                        value={fromDate}
                        max={toDate}
                        onChange={(e) => e.target.value && setFromDate(e.target.value)}
                        className="h-10 w-38 pointer-coarse:h-11"
                      />
                      <Input
                        type="date"
                        aria-label={t('reports.toDate')}
                        value={toDate}
                        min={fromDate}
                        max={today}
                        onChange={(e) => e.target.value && setToDate(e.target.value)}
                        className="h-10 w-38 pointer-coarse:h-11"
                      />
                    </>
                  )}
                  <FilterSelect
                    label={t('reports.period')}
                    value={preset}
                    onChange={handlePreset}
                    options={[
                      { value: 'TODAY', label: t('reports.presetToday') },
                      { value: 'LAST_7', label: t('reports.presetLast7') },
                      { value: 'LAST_30', label: t('reports.presetLast30') },
                      { value: 'THIS_MONTH', label: t('reports.presetThisMonth') },
                      { value: 'CUSTOM', label: t('reports.presetCustom') },
                    ]}
                  />
                </>
              )}
              <Button type="button" onClick={() => setEditing('new')}>
                <Plus aria-hidden />
                {t('retention.newPromoBtn')}
              </Button>
            </>
          }
        />

        <TabsContent value="customers" className="mt-0 space-y-4">
          <CustomersTab from={fromDate} to={toDate} />
        </TabsContent>
        <TabsContent value="offers" className="mt-0 space-y-4">
          <OffersTab onEdit={setEditing} />
        </TabsContent>
      </Tabs>

      {editing && (
        <OfferDialog offer={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
      )}
    </PageShell>
  )
}
