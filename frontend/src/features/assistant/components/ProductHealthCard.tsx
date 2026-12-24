import { useTranslation } from 'react-i18next'
import { Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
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
    <Card className="space-y-3 rounded-3xl p-4" data-testid="product-health">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Sparkles className="text-primary size-4.5" aria-hidden />
          {t('productHealth.title')}
        </h2>
        {data.enabled && (
          <Button
            type="button"
            size="sm"
            variant={data.body ? 'outline' : 'default'}
            className="min-h-11"
            loading={write.isPending}
            onClick={onWrite}
            data-testid="product-health-write"
          >
            {data.body ? t('productHealth.rewrite') : t('productHealth.write')}
          </Button>
        )}
      </div>
      {data.body ? (
        <>
          <p className="text-sm leading-relaxed break-words whitespace-pre-wrap" data-testid="product-health-body">
            {data.body}
          </p>
          <p className="text-muted-foreground text-xs">
            {t('productHealth.writtenAt', { when: data.createdAt ? fmtDateTime(data.createdAt) : '' })}
          </p>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">{t('productHealth.none')}</p>
      )}
    </Card>
  )
}
