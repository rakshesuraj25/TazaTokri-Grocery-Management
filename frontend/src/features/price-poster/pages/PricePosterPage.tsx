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
import { isCheaperNow } from '@/features/catalog/shopHelpers'
import type { PublicVegetable } from '@/features/catalog/types'
import { resolveVegetableImage } from '@/features/catalog/vegetableImages'
import { useShopContact } from '@/features/shop-contact/hooks'
import { pickName } from '@/hooks/useVegetableName'
import { todayIST } from '@/lib/dates'
import { formatPrice } from '@/lib/money'
import { cn } from '@/lib/utils'
import { drawPoster, POSTER_MAX_ITEMS } from '../drawPoster'

const LANGUAGES = [
  { value: 'mr', label: 'मराठी' },
  { value: 'hi', label: 'हिन्दी' },
  { value: 'en', label: 'English' },
] as const
type PosterLanguage = (typeof LANGUAGES)[number]['value']

const DATE_TAG: Record<PosterLanguage, string> = { mr: 'mr-IN-u-nu-latn', hi: 'hi-IN', en: 'en-IN' }

/** Only what a customer can buy now. What is cheaper now comes first, then today's fresh vegetables. */
function sellable(list: PublicVegetable[] | undefined) {
  return (list ?? [])
    .filter((v) => v.inStock && v.pricePerUnit != null)
    .sort(
      (a, b) =>
        Number(isCheaperNow(b)) - Number(isCheaperNow(a)) ||
        Number(b.arrivedToday ?? false) - Number(a.arrivedToday ?? false),
    )
}

/** As few pictures as possible, about equally full: 30 vegetables make two of 15, not 24 and 6. */
function intoPictures<T>(items: T[]): T[][] {
  const pictures = Math.ceil(items.length / POSTER_MAX_ITEMS)
  const size = Math.ceil(items.length / Math.max(1, pictures))
  return Array.from({ length: pictures }, (_, i) => items.slice(i * size, (i + 1) * size))
}

/** Today's prices as pictures for WhatsApp Status: one for up to 24 vegetables, more when there are more. */
export default function PricePosterPage() {
  const { t, i18n } = useTranslation()
  const vegetables = usePublicVegetables()
  const contact = useShopContact().data
  const list = useMemo(() => sellable(vegetables.data), [vegetables.data])
  const [language, setLanguage] = useState<PosterLanguage>(
    () => LANGUAGES.find((l) => i18n.language.startsWith(l.value))?.value ?? 'en',
  )
  /** Null until the owner changes something: every vegetable in stock. */
  const [picked, setPicked] = useState<number[] | null>(null)
  const [posters, setPosters] = useState<{ blob: Blob; url: string }[]>([])
  const [failed, setFailed] = useState(false)

  const chosen = useMemo(() => picked ?? list.map((v) => v.id), [picked, list])
  const items = useMemo(() => list.filter((v) => chosen.includes(v.id)), [list, chosen])
  const whatsapp = contact?.whatsapp || contact?.phone || null

  useEffect(() => {
    if (items.length === 0) return
    let current = true
    let urls: string[] = []
    const draw = async () => {
      await i18n.loadLanguages(language)
      const say = i18n.getFixedT(language)
      const date = new Intl.DateTimeFormat(DATE_TAG[language], {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date(`${todayIST()}T12:00:00`))
      const pictures = intoPictures(items)
      const blobs: Blob[] = []
      for (const [i, part] of pictures.entries()) {
        blobs.push(
          await drawPoster(
            part.map((v) => ({
              name: pickName(v, language),
              price: `${formatPrice(v.pricePerUnit)} / ${say(`units.${v.baseUnit}`)}`,
              photo: resolveVegetableImage(v.nameEn, v.imageUrl) || undefined,
              sign: isCheaperNow(v) ? say('shop.cheaperNow') : undefined,
            })),
            {
              shop: say('app.name'),
              title: say('pricePoster.heading'),
              date: pictures.length > 1 ? `${date} · ${i + 1}/${pictures.length}` : date,
              footer: [
                say('pricePoster.orderAt', { site: window.location.host }),
                ...(whatsapp ? [`WhatsApp: ${whatsapp}`] : []),
              ],
            },
          ),
        )
        if (!current) return
      }
      urls = blobs.map((blob) => URL.createObjectURL(blob))
      setPosters(blobs.map((blob, i) => ({ blob, url: urls[i] })))
      setFailed(false)
    }
    draw().catch(() => current && setFailed(true))
    return () => {
      current = false
      urls.forEach((url) => URL.revokeObjectURL(url))
    }
  }, [items, language, whatsapp, i18n])

  const share = async () => {
    if (posters.length === 0) return
    const files = posters.map(
      ({ blob }, i) =>
        new File([blob], `tazatokri-${todayIST()}${posters.length > 1 ? `-${i + 1}` : ''}.jpg`, {
          type: 'image/jpeg',
        }),
    )
    if (navigator.canShare?.({ files })) {
      try {
        await navigator.share({ files })
      } catch (err) {
        if ((err as Error).name !== 'AbortError') toast.error(t('pricePoster.failed'))
      }
      return
    }
    posters.forEach(({ url }, i) => {
      const link = document.createElement('a')
      link.href = url
      link.download = files[i].name
      link.click()
    })
    toast.success(t('pricePoster.saved'))
  }
  const canShare = typeof navigator.canShare === 'function'

  const toggle = (id: number) =>
    setPicked(chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id])
  const fresh = list.filter((v) => v.arrivedToday)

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
            ) : posters.length > 0 ? (
              <ul className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto">
                {posters.map(({ url }, i) => {
                  const label = t('pricePoster.picture', { n: i + 1, total: posters.length })
                  return (
                    <li
                      key={url}
                      className={cn(
                        'mx-auto w-full max-w-72 shrink-0 snap-center',
                        posters.length > 1 && 'w-[88%]',
                      )}
                    >
                      {posters.length > 1 && (
                        <p className="text-muted-foreground mb-1 text-center text-xs font-semibold">
                          {label}
                        </p>
                      )}
                      <img
                        src={url}
                        alt={posters.length > 1 ? label : t('pricePoster.preview')}
                        className="border-border aspect-[9/16] w-full rounded-xl border"
                        data-testid="poster-image"
                      />
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="skeleton mx-auto aspect-[9/16] w-full max-w-72 rounded-xl" />
            )}
            <Button
              onClick={() => void share()}
              disabled={posters.length === 0 || items.length === 0 || failed}
            >
              {canShare ? <Share2 aria-hidden /> : <Download aria-hidden />}
              {t(canShare ? 'pricePoster.share' : 'pricePoster.download')}
            </Button>
            <p className="text-muted-foreground text-xs">{t('pricePoster.shareHint')}</p>
          </Panel>

          <Panel
            title={t('pricePoster.choose')}
            description={t('pricePoster.chooseHint', {
              count: items.length,
              pictures: Math.ceil(items.length / POSTER_MAX_ITEMS),
              max: POSTER_MAX_ITEMS,
            })}
            icon={<ListChecks className="text-primary" aria-hidden />}
          >
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => setPicked(null)}>
                {t('pricePoster.selectAll')} ({list.length})
              </Button>
              {fresh.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPicked(fresh.map((v) => v.id))}
                >
                  {t('pricePoster.fresh')} ({fresh.length})
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setPicked([])}>
                {t('pricePoster.selectNone')}
              </Button>
            </div>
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
