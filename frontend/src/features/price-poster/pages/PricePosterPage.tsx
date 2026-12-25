import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Download, ImageIcon, ListChecks, Share2 } from 'lucide-react'
import { toast } from 'sonner'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { FilterChips } from '@/components/Filters'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Button } from '@/components/ui/button'
import { usePublicVegetables } from '@/features/catalog/hooks'
import type { PublicVegetable } from '@/features/catalog/types'
import { resolveVegetableImage } from '@/features/catalog/vegetableImages'
import { useShopContact } from '@/features/shop-contact/hooks'
import { pickName } from '@/hooks/useVegetableName'
import { todayIST } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import { drawPoster, POSTER_MAX_ITEMS } from '../drawPoster'

const LANGUAGES = [
  { value: 'mr', label: 'मराठी' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'en', label: 'English' },
] as const
type PosterLanguage = (typeof LANGUAGES)[number]['value']

const DATE_TAG: Record<PosterLanguage, string> = { mr: 'mr-IN-u-nu-latn', hi: 'hi-IN', en: 'en-IN' }

/** Only what a customer can buy now. Today's fresh vegetables first. */
function sellable(list: PublicVegetable[] | undefined) {
  return (list ?? [])
    .filter((v) => v.inStock && v.pricePerUnit != null)
    .sort((a, b) => Number(b.arrivedToday ?? false) - Number(a.arrivedToday ?? false))
}

/** Today's prices as one picture for WhatsApp Status. */
export default function PricePosterPage() {
  const { t, i18n } = useTranslation()
  const vegetables = usePublicVegetables()
  const contact = useShopContact().data
  const list = useMemo(() => sellable(vegetables.data), [vegetables.data])
  const [language, setLanguage] = useState<PosterLanguage>(
    () => LANGUAGES.find((l) => i18n.language.startsWith(l.value))?.value ?? 'en',
  )
  /** Null until the owner changes something: then the first ones that fit. */
  const [picked, setPicked] = useState<number[] | null>(null)
  const [poster, setPoster] = useState<{ blob: Blob; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  const chosen = useMemo(
    () => picked ?? list.slice(0, POSTER_MAX_ITEMS).map((v) => v.id),
    [picked, list],
  )
  const items = useMemo(() => list.filter((v) => chosen.includes(v.id)), [list, chosen])
  const whatsapp = contact?.whatsapp || contact?.phone || null

  useEffect(() => {
    if (items.length === 0) return
    let current = true
    let url = ''
    const draw = async () => {
      await i18n.loadLanguages(language)
      const say = i18n.getFixedT(language)
      const blob = await drawPoster(
        items.map((v) => ({
          name: pickName(v, language),
          price: `${formatPrice(v.pricePerUnit)} / ${say(`units.${v.baseUnit}`)}`,
          photo: resolveVegetableImage(v.nameEn, v.imageUrl) || undefined,
        })),
        {
          shop: say('app.name'),
          title: say('pricePoster.heading'),
          date: new Intl.DateTimeFormat(DATE_TAG[language], {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          }).format(new Date(`${todayIST()}T12:00:00`)),
          footer: [
            say('pricePoster.orderAt', { site: window.location.host }),
            ...(whatsapp ? [`WhatsApp: ${whatsapp}`] : []),
          ],
        },
      )
      if (!current) return
      url = URL.createObjectURL(blob)
      setPoster({ blob, url })
      setFailed(false)
    }
    draw().catch(() => current && setFailed(true))
    return () => {
      current = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [items, language, whatsapp, i18n])

  const fileName = `tazatokri-${todayIST()}.jpg`
  const share = async () => {
    if (!poster) return
    const file = new File([poster.blob], fileName, { type: 'image/jpeg' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
      } catch (err) {
        if ((err as Error).name !== 'AbortError') toast.error(t('pricePoster.failed'))
      }
      return
    }
    const link = document.createElement('a')
    link.href = poster.url
    link.download = fileName
    link.click()
    toast.success(t('pricePoster.saved'))
  }
  const canShare = typeof navigator.canShare === 'function'

  const toggle = (id: number) => {
    if (chosen.includes(id)) return setPicked(chosen.filter((x) => x !== id))
    if (chosen.length >= POSTER_MAX_ITEMS) {
      toast.info(t('pricePoster.full', { max: POSTER_MAX_ITEMS }))
      return
    }
    setPicked([...chosen, id])
  }

  return (
    <PageShell>
      <PageHeader
        title={t('nav.pricePoster')}
        breadcrumbs={[{ label: t('staff.groups.products') }, { label: t('nav.pricePoster') }]}
      />
      {vegetables.isPending ? (
        <ListSkeleton rows={6} />
      ) : vegetables.isError ? (
        <ErrorState onRetry={() => void vegetables.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState title={t('pricePoster.nothing')} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(16rem,22rem)]">
          <Panel
            title={t('pricePoster.preview')}
            icon={<ImageIcon className="text-primary" aria-hidden />}
            className="md:order-2 lg:sticky lg:top-18"
          >
            <FilterChips
              label={t('pricePoster.language')}
              value={language}
              onChange={setLanguage}
              options={LANGUAGES.map((l) => ({ ...l }))}
            />
            {failed ? (
              <ErrorState title={t('pricePoster.failed')} />
            ) : items.length === 0 ? (
              <EmptyState compact title={t('pricePoster.chooseOne')} />
            ) : poster ? (
              <img
                src={poster.url}
                alt={t('pricePoster.preview')}
                className="border-border mx-auto aspect-[9/16] w-full max-w-72 rounded-xl border"
                data-testid="poster-image"
              />
            ) : (
              <div className="skeleton mx-auto aspect-[9/16] w-full max-w-72 rounded-xl" />
            )}
            <Button onClick={() => void share()} disabled={!poster || items.length === 0 || failed}>
              {canShare ? <Share2 aria-hidden /> : <Download aria-hidden />}
              {t(canShare ? 'pricePoster.share' : 'pricePoster.download')}
            </Button>
            <p className="text-muted-foreground text-xs">{t('pricePoster.shareHint')}</p>
          </Panel>

          <Panel
            title={t('pricePoster.choose')}
            description={t('pricePoster.chooseHint', {
              count: items.length,
              max: POSTER_MAX_ITEMS,
            })}
            icon={<ListChecks className="text-primary" aria-hidden />}
          >
            <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 md:max-lg:grid-cols-1">
              {list.map((v) => (
                <label
                  key={v.id}
                  className="border-border/70 flex min-h-11 cursor-pointer items-center gap-2.5 border-b text-sm"
                >
                  <input
                    type="checkbox"
                    className="accent-primary size-4.5 shrink-0"
                    checked={chosen.includes(v.id)}
                    onChange={() => toggle(v.id)}
                  />
                  <span className="min-w-0 flex-1 break-words">{pickName(v, i18n.language)}</span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatPrice(v.pricePerUnit)} / {t(`units.${v.baseUnit}`)}
                  </span>
                </label>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </PageShell>
  )
}
