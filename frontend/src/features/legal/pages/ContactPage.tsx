import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Mail, MapPin, MessageCircle, Phone, Store, UserRound } from 'lucide-react'
import { ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { buildWaMeUrl } from '@/features/notifications/whatsappTemplates'
import { useShopContact } from '@/features/shop-contact/hooks'

export default function ContactPage() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useShopContact()
  const empty = data && Object.values(data).every((v) => !v)

  return (
    <PageShell className="max-w-3xl">
      <PageHeader title={t('legal.contact')} serif />
      {isPending ? (
        <ListSkeleton rows={4} />
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <Panel
          title={data.legalName || 'TazaTokri'}
          icon={<Store className="text-primary" aria-hidden />}
        >
          {empty && <p className="text-muted-foreground text-sm">{t('legal.contactEmpty')}</p>}
          <dl className="divide-border/70 divide-y">
            <Row icon={<Phone />} label={t('shopContact.phone')} value={data.phone}>
              <a className="text-primary font-semibold underline" href={`tel:+91${data.phone}`}>
                +91 {data.phone}
              </a>
            </Row>
            <Row icon={<MessageCircle />} label={t('shopContact.whatsapp')} value={data.whatsapp}>
              <a
                className="text-primary font-semibold underline"
                href={buildWaMeUrl(data.whatsapp, '')}
                target="_blank"
                rel="noopener noreferrer"
              >
                +91 {data.whatsapp}
              </a>
            </Row>
            <Row icon={<Mail />} label={t('shopContact.email')} value={data.email}>
              <a className="text-primary font-semibold underline" href={`mailto:${data.email}`}>
                {data.email}
              </a>
            </Row>
            <Row icon={<MapPin />} label={t('shopContact.address')} value={data.address}>
              {data.address}
            </Row>
            <Row
              icon={<UserRound />}
              label={t('shopContact.complaintsName')}
              value={data.complaintsName}
            >
              {data.complaintsName}
            </Row>
          </dl>
          <p className="text-muted-foreground text-sm">{t('legal.contactOrderProblem')}</p>
        </Panel>
      )}
    </PageShell>
  )
}

function Row({
  icon,
  label,
  value,
  children,
}: {
  icon: ReactNode
  label: string
  value: string | null
  children: ReactNode
}) {
  if (!value) return null
  return (
    <div className="flex min-h-12 items-start gap-3 py-2.5">
      <span className="text-muted-foreground mt-0.5 [&_svg]:size-4.5" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-muted-foreground text-xs">{label}</dt>
        <dd className="text-sm break-words">{children}</dd>
      </div>
    </div>
  )
}
