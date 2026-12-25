import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { MoneyDisplay } from '@/components/MoneyDisplay'
import { useVegetableName } from '@/hooks/useVegetableName'
import { translatePackLabel } from '@/lib/i18nFormatters'
import { useCartStore } from '@/features/cart/store'
import { useBoughtTogether, usePublicVegetables } from '@/features/catalog/hooks'
import type { PublicUnitOption, PublicVegetable } from '@/features/catalog/types'

interface Suggestion {
  veg: PublicVegetable
  option: PublicUnitOption
}

/**
 * Phase 5.3: "often bought together" under the basket. Ids come from the server; names and prices come
 * from the catalog the shop already loaded, so a suggestion is never shown at an old price.
 */
export function TogetherSuggestions() {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const items = useCartStore((s) => s.items)
  const addItem = useCartStore((s) => s.addItem)
  const ids = [...new Set(items.map((i) => Number(i.vegetableId)))].filter(Number.isFinite)
  const together = useBoughtTogether(ids)
  const catalog = usePublicVegetables()

  const byId = new Map((catalog.data ?? []).map((v) => [v.id, v]))
  const suggestions: Suggestion[] = (together.data ?? []).flatMap((id) => {
    const veg = byId.get(id)
    if (!veg || !veg.inStock) return []
    const option = veg.options.find((o) => o.defaultOption) ?? veg.options[0]
    if (!option || option.price === null || option.price === undefined) return []
    return [{ veg, option }]
  })
  if (suggestions.length === 0) return null

  const add = ({ veg, option }: Suggestion) =>
    addItem({
      vegetableId: String(veg.id),
      unitId: String(option.unitId),
      count: 1,
      nameEn: veg.nameEn,
      nameMr: veg.nameMr ?? undefined,
      nameHi: veg.nameHi ?? undefined,
      unitLabel: option.label,
      pricePerUnit: String(option.price),
      quantityInBaseUnit: String(option.quantityInBaseUnit),
      availableStock:
        veg.availableStock !== undefined && veg.availableStock !== null
          ? String(veg.availableStock)
          : undefined,
    })

  return (
    <section aria-labelledby="together-title" className="space-y-2" data-testid="together">
      <h3 id="together-title" className="text-sm font-semibold">
        {t('together.title')}
      </h3>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {suggestions.map((s) => (
          <li
            key={s.veg.id}
            className="border-border bg-card flex min-w-0 items-center justify-between gap-2 rounded-xl border p-2"
          >
            <span className="min-w-0">
              <span className="line-clamp-2 text-sm leading-snug font-medium break-words">
                {name(s.veg)}
              </span>
              <span className="text-muted-foreground text-xs">
                {translatePackLabel(s.option.label, t)} ·{' '}
                <MoneyDisplay trimZeroPaise value={String(s.option.price)} />
              </span>
            </span>
            <button
              type="button"
              onClick={() => add(s)}
              className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors"
              aria-label={t('together.add', { name: name(s.veg) })}
              data-testid={`together-add-${s.veg.id}`}
            >
              <Plus className="size-5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
