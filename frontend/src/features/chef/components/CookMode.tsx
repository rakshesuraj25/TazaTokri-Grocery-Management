import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Check, Volume2, VolumeX } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { CookingFriends } from '@/features/dishes/components/CookingFriends'
import { DishPhoto } from '@/features/dishes/components/DishPhoto'
import { mainParts } from '@/features/dishes/dishPlan'
import type { Dish } from '@/features/dishes/dishes'
import { cn } from '@/lib/utils'
import type { Recipe } from '../types'
import { useReadAloud } from '../useReadAloud'
import { useStayAwake } from '../useStayAwake'
import { StepTimer } from './StepTimer'

/** One step at a time, in letters that can be read from the stove. The screen stays on. */
export function CookMode({
  dish,
  recipe,
  lang,
  startAt,
  onLeave,
}: {
  dish: Dish
  recipe: Recipe
  lang: string
  startAt: number
  onLeave: () => void
}) {
  const { t } = useTranslation()
  const [at, setAt] = useState(startAt)
  const [isLoud, setIsLoud] = useState(false)
  const { canRead, read, stop } = useReadAloud(lang)
  useStayAwake()
  const { steps } = recipe
  const isDone = at >= steps.length
  const text = steps[at]?.text
  const friends = [...new Set([...mainParts(dish).map(([slug]) => slug), 'tomato'])].slice(0, 5)

  useEffect(() => {
    if (isLoud && text) read(text)
  }, [isLoud, text, read])

  const toggleVoice = () => {
    if (isLoud) {
      stop()
      setIsLoud(false)
    } else if (text && read(text)) setIsLoud(true)
    else toast.error(t('chef.noVoice'))
  }

  return (
    <>
      <SidePanelBody>
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-2 flex-1 rounded-full transition-colors duration-500',
                i < at ? 'bg-primary' : i === at ? 'bg-amber-400' : 'bg-muted',
              )}
            />
          ))}
        </div>

        {isDone ? (
          <div data-testid="cook-done" className="space-y-3 text-center">
            <div className="relative isolate overflow-hidden rounded-2xl bg-[#26180d]">
              <span aria-hidden className="block aspect-[4/3]">
                <DishPhoto
                  big
                  dish={dish}
                  slugs={mainParts(dish).map(([slug]) => slug)}
                  className="animate-simmer"
                />
              </span>
              <CookingFriends slugs={friends} className="absolute inset-x-2 bottom-1 h-[42%]" />
            </div>
            <p className="font-organic text-3xl font-semibold">{t('chef.enjoy')}</p>
            <p className="text-muted-foreground">{t('chef.enjoyHint')}</p>
          </div>
        ) : (
          <div data-testid="cook-step" className="min-h-[24rem] space-y-4">
            <div className="flex items-end justify-between gap-2">
              <p className="font-display text-primary pb-2 text-lg font-bold">
                {t('chef.step', { step: at + 1, count: steps.length })}
              </p>
              <VegetableFriend
                slug="tomato"
                isChef
                gesture={at % 2 === 0 ? 'wave' : 'rest'}
                className="h-34"
              />
            </div>
            <p
              key={at}
              aria-live="polite"
              className="font-organic animate-fade-in text-[1.7rem] leading-snug font-semibold"
            >
              {text}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <StepTimer isBig dish={dish.id} step={at} minutes={steps[at].minutes} />
              {canRead && (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  className="rounded-full"
                  aria-pressed={isLoud}
                  onClick={toggleVoice}
                >
                  {isLoud ? <VolumeX aria-hidden /> : <Volume2 aria-hidden />}
                  {t(isLoud ? 'chef.stopReading' : 'chef.readAloud')}
                </Button>
              )}
            </div>
          </div>
        )}
      </SidePanelBody>

      <SidePanelFooter>
        <div className="flex gap-2">
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="h-14 flex-1 text-base"
            onClick={() => (at === 0 ? onLeave() : setAt(at - 1))}
          >
            <ArrowLeft aria-hidden />
            {t('chef.previous')}
          </Button>
          <Button
            type="button"
            size="lg"
            className="h-14 flex-[2] text-base"
            onClick={() => (isDone ? onLeave() : setAt(at + 1))}
          >
            {isDone || at === steps.length - 1 ? (
              <>
                <Check aria-hidden />
                {t(isDone ? 'common.close' : 'chef.finish')}
              </>
            ) : (
              <>
                {t('chef.next')}
                <ArrowRight aria-hidden />
              </>
            )}
          </Button>
        </div>
      </SidePanelFooter>
    </>
  )
}
