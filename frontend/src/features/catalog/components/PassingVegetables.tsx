import { useMemo, useRef, useState } from 'react'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { usePublicVegetables } from '../hooks'
import { mixKinds } from '../shopHelpers'
import type { PublicVegetable } from '../types'
import { usePassingPhotos } from '../usePassingPhotos'
import { vegetableSlug } from '../vegetableImages'
import { NamedPhoto } from './NamedPhoto'

type Shown = Pick<PublicVegetable, 'nameEn' | 'nameMr' | 'nameHi' | 'imageUrl' | 'category'>

/** Shown until the list of today is here, and first in the row afterwards, so that nothing jumps. */
const FIRST: Shown[] = [
  { nameEn: 'Tomato', category: 'Everyday Vegetables' },
  { nameEn: 'Spinach (Palak)', category: 'Leafy Greens' },
  { nameEn: 'Carrot (Gajar)', category: 'Roots & Tubers' },
  { nameEn: 'Okra (Bhendi)', category: 'Everyday Vegetables' },
]
const FITS = FIRST.length

/** The row moves on this often: slower than in the shop, because people type right next to it. */
const STEP_MS = 2000

/** The photo that has just left, the ones that fit, and the next one, which loads before it comes into view. */
const PLACES = [-1, 0, 1, 2, 3, FITS]

function inTheRow(today: PublicVegetable[] = []): Shown[] {
  const available = today.filter((v) => v.inStock)
  if (available.length < FITS) return FIRST
  const place = (v: Shown) =>
    FIRST.findIndex((f) => vegetableSlug(f.nameEn) === vegetableSlug(v.nameEn))
  return [
    ...available.filter((v) => place(v) >= 0).sort((a, b) => place(a) - place(b)),
    ...mixKinds(available.filter((v) => place(v) < 0)),
  ]
}

/** Everything that can be bought today passes by, four photos at a time, round and round. */
export function PassingVegetables() {
  // Phones do not show the green panel, so they do not ask for the list either.
  const shown = useMediaQuery('(min-width: 1024px)')
  const { data } = usePublicVegetables(shown)
  const row = useRef<HTMLDivElement>(null)
  const ready = useRef(new Set<string>())
  const [turn, setTurn] = useState(0)

  const vegetables = useMemo(() => inTheRow(data), [data])
  const moves = vegetables.length > FITS

  usePassingPhotos(
    row,
    moves
      ? () =>
          // On a slow connection the row waits until the next photo is here.
          setTurn((now) =>
            ready.current.has(vegetables[(now + FITS) % vegetables.length].nameEn) ? now + 1 : now,
          )
      : null,
    STEP_MS,
  )

  return (
    <div ref={row} aria-hidden className="relative overflow-hidden rounded-xl">
      {/* Gives the row its height: the photos lie on top of each other. */}
      <div className="aspect-square w-[calc((100%-1.875rem)/4)]" />
      {PLACES.filter((place) => turn + place >= 0 && (moves || place < FITS)).map((place) => {
        const vegetable = vegetables[(turn + place) % vegetables.length]
        return (
          <div
            key={turn + place}
            data-testid={place >= 0 && place < FITS ? 'passing-vegetable' : undefined}
            className="absolute inset-y-0 left-0 w-[calc((100%-1.875rem)/4)] rounded-xl bg-white/10 p-1.5 transition-transform duration-700"
            style={{ transform: `translateX(calc((100% + 0.625rem) * ${place}))` }}
          >
            <NamedPhoto
              vegetable={vegetable}
              shownWidth="8rem"
              className="!rounded-lg border-0"
              onReady={() => ready.current.add(vegetable.nameEn)}
            />
          </div>
        )
      })}
    </div>
  )
}
