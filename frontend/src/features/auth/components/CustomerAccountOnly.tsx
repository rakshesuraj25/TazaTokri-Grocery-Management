import { useTranslation } from 'react-i18next'
import { Outlet } from 'react-router-dom'
import { Store } from 'lucide-react'
import { EmptyState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { useAuthStore } from '../store'
import { canOrderOnline, workHomeOf } from '../workHome'
import { WorkAccountActions } from './WorkAccountActions'

/**
 * Around the pages that only work with a customer account. The owner, staff and riders used to get
 * "Something went wrong" there; now they read why and get the page they were looking for.
 */
export function CustomerAccountOnly() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  if (canOrderOnline(user)) return <Outlet />

  const isRider = workHomeOf(user)?.role === 'DELIVERY'
  return (
    <PageShell>
      <EmptyState
        icon={<Store className="size-8" aria-hidden />}
        headingLevel="h1"
        title={t('workHome.noticeTitle')}
        description={t(isRider ? 'workHome.noticeRider' : 'workHome.noticeText')}
        action={<WorkAccountActions className="justify-center" />}
      />
    </PageShell>
  )
}
