import { useTranslation } from 'react-i18next'
import { Share2 } from 'lucide-react'
import { toast } from 'sonner'

/**
 * Sends the address of what is on the screen, for example on WhatsApp. A PC without a share menu copies it instead.
 * Sits in the corner of a picture.
 */
export function ShareButton({ title, search }: { title: string; search: string }) {
  const { t } = useTranslation()

  const share = async () => {
    const url = `${window.location.origin}/shop${search}`
    try {
      if (navigator.share) await navigator.share({ title: `${title} · TazaTokri`, url })
      else {
        await navigator.clipboard.writeText(url)
        toast.success(t('shop.linkCopied'))
      }
    } catch (error) {
      // Closing the share menu is not a mistake.
      if ((error as Error).name !== 'AbortError') toast.error(t('common.error'))
    }
  }

  return (
    <button
      type="button"
      onClick={() => void share()}
      aria-label={t('shop.share', { name: title })}
      title={t('shop.share', { name: title })}
      className="text-foreground hover:text-primary absolute top-0 right-0 z-10 flex size-11 items-center justify-center transition-colors"
    >
      <span className="bg-card/90 flex size-8 items-center justify-center rounded-full shadow-xs">
        <Share2 className="size-4" aria-hidden />
      </span>
    </button>
  )
}
