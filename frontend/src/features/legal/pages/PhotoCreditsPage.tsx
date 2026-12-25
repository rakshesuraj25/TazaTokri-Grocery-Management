import { useTranslation } from 'react-i18next'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { VegetableImage } from '@/components/VegetableImage'
import { Card } from '@/components/ui/card'
import { useVegetableName } from '@/hooks/useVegetableName'
import { PHOTO_CREDITS } from '../photoCredits'

/** Thanks the people whose photos we use, with the licence and the original, as those licences ask. */
export default function PhotoCreditsPage() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  return (
    <PageShell className="max-w-3xl">
      <PageHeader title={t('legal.photoTitle')} subtitle={t('legal.photoText')} serif />
      <Card className="p-0">
        <ul className="divide-border/70 divide-y">
          {PHOTO_CREDITS.map(({ nameEn, author, licence, licenceUrl, source }) => (
            <li key={nameEn} className="flex items-center gap-3 px-4 py-2 text-sm">
              <VegetableImage nameEn={nameEn} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{name({ nameEn })}</span>
                <span className="text-muted-foreground break-words">
                  {author} ·{' '}
                  {licenceUrl ? (
                    <a href={licenceUrl} target="_blank" rel="noreferrer" className="underline">
                      {licence}
                    </a>
                  ) : (
                    licence
                  )}
                </span>
              </span>
              <a
                href={source}
                target="_blank"
                rel="noreferrer"
                className="text-primary inline-flex min-h-11 shrink-0 items-center font-semibold underline"
              >
                {t('legal.photoOriginal')}
              </a>
            </li>
          ))}
        </ul>
      </Card>
    </PageShell>
  )
}
