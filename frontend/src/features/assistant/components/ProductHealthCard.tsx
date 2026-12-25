import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { AiMark } from '@/components/AiMark'
import { Panel } from '@/components/Panel'
import { fmtDateTime } from '@/lib/dates'
import { assistantErrorText } from '../errorText'
import { useProductHealth, useWriteProductHealth } from '../hooks'

/**
 * Phase 5.9: the AI's note on which vegetables need attention this month and why, from the shop's own
 * reports. Written automatically on the 1st for the month before; the owner can ask for it any time.
 */
export function ProductHealthCard({ month }: { month: string }) {
  const { t, i18n } = useTranslation()
  const lang = (i18n.resolvedLanguage ?? i18n.language ?? 'en').slice(0, 2)
  const note = useProductHealth(month, lang)
  const write = useWriteProductHealth(month, lang)
  const data = note.data

  if (!data || (!data.enabled && !data.body)) return null

  const onWrite = () =>
    write.mutate(undefined, { onError: (err) => toast.error(assistantErrorText(t, err)) })

  return (
    <Panel
      data-testid="product-health"
      icon={<AiMark size="sm" />}
      title={t('productHealth.title')}
      action={
        data.enabled && (
          <Button
            type="button"
            size="sm"
            variant={data.body ? 'outline' : 'default'}
            className="pointer-coarse:h-11"
            loading={write.isPending}
            onClick={onWrite}
            data-testid="product-health-write"
          >
            {data.body ? t('productHealth.rewrite') : t('productHealth.write')}
          </Button>
        )
      }
    >
      {data.body ? (
        <>
          <p
            className="max-w-prose text-sm leading-relaxed break-words whitespace-pre-wrap"
            data-testid="product-health-body"
          >
            {data.body}
          </p>
          <p className="text-muted-foreground text-xs">
            {t('productHealth.writtenAt', {
              when: data.createdAt ? fmtDateTime(data.createdAt) : '',
            })}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">{t('productHealth.none')}</p>
      )}
    </Panel>
  )
}
