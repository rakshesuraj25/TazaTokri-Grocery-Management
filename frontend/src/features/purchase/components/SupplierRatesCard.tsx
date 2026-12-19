import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { fmtDate } from '@/lib/dates'
import { api } from '@/lib/api'

interface SupplierRate {
  supplierId: number
  supplierName: string
  lastRate: string | number
  lastDate: string
  lowestRate: string | number
  averageRate: string | number
  purchases: number
  cheapestLastRate: boolean
}

interface VegetableRates {
  vegetableId: number
  vegetable: string
  unit: string | null
  suppliers: SupplierRate[]
}

/** Read-only: what each supplier charged per vegetable recently. */
export function SupplierRatesCard() {
  const { t } = useTranslation()
  const [days, setDays] = useState(90)
  const rates = useQuery({
    queryKey: ['purchase', 'rate-comparison', days],
    queryFn: () => api.get<VegetableRates[]>(`/api/suppliers/rate-comparison?days=${days}`),
  })

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <div>
          <CardTitle className="text-base">{t('suppliers.ratesTitle')}</CardTitle>
          <p className="text-muted-foreground text-xs">{t('suppliers.ratesHint')}</p>
        </div>
        <div className="flex gap-1.5" role="group" aria-label={t('suppliers.ratesPeriod')}>
          {[30, 90, 180].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={days === d ? 'default' : 'outline'}
              aria-pressed={days === d}
              onClick={() => setDays(d)}
            >
              {t('suppliers.ratesDays', { count: d })}
            </Button>
          ))}
        </div>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {rates.data && rates.data.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t('suppliers.ratesNone')}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr>
                <th className="py-1.5 pr-3">{t('suppliers.ratesVegetable')}</th>
                <th className="py-1.5 pr-3">{t('suppliers.ratesSupplier')}</th>
                <th className="py-1.5 pr-3">{t('suppliers.ratesLast')}</th>
                <th className="py-1.5 pr-3">{t('suppliers.ratesLowest')}</th>
                <th className="py-1.5 pr-3">{t('suppliers.ratesAverage')}</th>
                <th className="py-1.5">{t('suppliers.ratesPurchases')}</th>
              </tr>
            </thead>
            <tbody>
              {rates.data?.flatMap((v) =>
                v.suppliers.map((s, idx) => (
                  <tr key={`${v.vegetableId}-${s.supplierId}`} className={idx === 0 ? 'border-t' : ''}>
                    <td className="py-1.5 pr-3 font-semibold">{idx === 0 ? v.vegetable : ''}</td>
                    <td className="py-1.5 pr-3">
                      {s.supplierName}{' '}
                      {s.cheapestLastRate && <Badge variant="success">{t('suppliers.ratesCheapest')}</Badge>}
                    </td>
                    <td className="py-1.5 pr-3">
                      <MoneyDisplay value={s.lastRate} />
                      {v.unit ? `/${v.unit.toLowerCase()}` : ''}{' '}
                      <span className="text-muted-foreground text-xs">{fmtDate(s.lastDate)}</span>
                    </td>
                    <td className="py-1.5 pr-3"><MoneyDisplay value={s.lowestRate} /></td>
                    <td className="py-1.5 pr-3"><MoneyDisplay value={s.averageRate} /></td>
                    <td className="py-1.5">{s.purchases}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  )
}
