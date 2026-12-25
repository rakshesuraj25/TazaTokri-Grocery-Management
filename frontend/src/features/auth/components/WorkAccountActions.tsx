import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useAuthStore } from '../store'
import { workHomeOf } from '../workHome'
import { WorkHomeLink } from './WorkHomeLink'

/** On pages for customers: sends people who work here to the customers' orders or back to their work. */
export function WorkAccountActions({ className }: { className?: string }) {
  const { t } = useTranslation()
  // Riders cannot open the staff orders page
  const isRider = workHomeOf(useAuthStore((s) => s.user))?.role === 'DELIVERY'
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {!isRider && (
        <Button asChild>
          <Link to="/staff/orders">{t('workHome.seeOrders')}</Link>
        </Button>
      )}
      <WorkHomeLink
        className={
          isRider ? undefined : 'bg-card text-primary border-border hover:bg-secondary border'
        }
      />
    </div>
  )
}
