import { useTranslation } from 'react-i18next'
import { ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { ListSkeleton } from '@/components/Skeletons'
import { RiderDayPanel } from '../components/RiderDayPanel'
import { useMyDeliveryDay } from '../hooks'

/** What the rider did today and the cash to hand over. */
export default function RiderDayPage() {
  const { t } = useTranslation()
  const day = useMyDeliveryDay()
  return (
    <PageShell className="max-w-3xl">
      <PageHeader serif title={t('bar.myDay')} subtitle={t('delivery.dayPageHint')} />
      {day.isPending ? (
        <ListSkeleton rows={3} />
      ) : day.isError ? (
        <ErrorState onRetry={() => void day.refetch()} />
      ) : (
        <RiderDayPanel day={day.data} />
      )}
    </PageShell>
  )
}
