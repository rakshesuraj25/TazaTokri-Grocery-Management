import { useTranslation } from 'react-i18next'
import { Bell, BellRing } from 'lucide-react'
import { cn } from '@/lib/utils'
import { timeLeft, useCookTimers, useNow } from '../cookTimer'

/** Starts a clock for this step. It goes on when the panel is closed, and the tomato at the bottom shows it. */
export function StepTimer({
  dish,
  step,
  minutes,
  isBig = false,
}: {
  dish: string
  step: number
  minutes: number
  isBig?: boolean
}) {
  const { t } = useTranslation()
  const timer = useCookTimers((s) => s.timers.find((x) => x.dish === dish && x.step === step))
  const { start, stop } = useCookTimers.getState()
  const now = useNow(timer !== undefined)
  if (minutes < 2) return null
  return (
    <button
      type="button"
      onClick={() => (timer ? stop(dish, step) : start(dish, step, minutes))}
      aria-label={timer ? t('chef.timer.stop') : undefined}
      className={cn(
        'flex w-fit items-center gap-2 rounded-full border font-semibold transition-colors',
        isBig ? 'min-h-12 px-5 text-base' : 'mt-2 min-h-11 px-3.5 text-sm',
        timer
          ? 'border-amber-500 bg-amber-300 text-[#2a1a0e]'
          : 'border-border bg-card hover:border-primary/50',
      )}
    >
      {timer ? (
        <>
          <BellRing className="size-4" aria-hidden />
          <span className="money-num">{timeLeft(timer, now)}</span>
        </>
      ) : (
        <>
          <Bell className="text-primary size-4" aria-hidden />
          {t('chef.timer.start', { count: minutes })}
        </>
      )}
    </button>
  )
}
