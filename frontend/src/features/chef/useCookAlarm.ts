import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { dishById } from '@/features/dishes/dishPlan'
import { useVegetableName } from '@/hooks/useVegetableName'
import { ring, timeLeft, useCookTimers, useNow, type CookTimer } from './cookTimer'

/** Rings when a step on the stove is done. Gives the timer that ends next, and the time that is left. */
export function useCookAlarm(openRecipe: (dish: string) => void) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const timers = useCookTimers((s) => s.timers)
  const now = useNow(timers.length > 0)
  const next: CookTimer | undefined = timers[0]

  useEffect(() => {
    for (const { dish, step, endsAt } of timers) {
      if (endsAt > now) continue
      useCookTimers.getState().stop(dish, step)
      const known = dishById(dish)
      if (!known) continue
      ring()
      toast.success(t('chef.timer.done', { dish: name(known), step: step + 1 }), {
        id: `cook-${dish}-${step}`,
        duration: 60_000,
        action: { label: t('chef.openRecipe'), onClick: () => openRecipe(dish) },
      })
    }
  }, [timers, now, t, name, openRecipe])

  return next && { dish: next.dish, left: timeLeft(next, now) }
}
