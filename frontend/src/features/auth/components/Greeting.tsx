import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { MoonStar, Sun, Sunrise, Sunset } from 'lucide-react'
import { useAuthStore } from '@/features/auth/store'
import { useDayPart } from '@/hooks/useDayPart'
import { deviceZone, type DayPart } from '@/lib/dayPart'
import type { SectionTone } from '@/lib/sectionTone'
import { cn } from '@/lib/utils'
import { greetingFor } from '../greeting'

const SKY: Record<DayPart, { icon: typeof Sun; tone: SectionTone }> = {
  morning: { icon: Sunrise, tone: 'turmeric' },
  afternoon: { icon: Sun, tone: 'leaf' },
  evening: { icon: Sunset, tone: 'brinjal' },
  night: { icon: MoonStar, tone: 'water' },
}

/** One line: the greeting for this person and, after it, something useful or kind. */
export function GreetingLine({
  children,
  className,
}: {
  children?: ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  const fullName = useAuthStore((s) => s.user?.fullName)
  const { icon: Icon, tone } = SKY[useDayPart(deviceZone())]
  return (
    <p
      data-testid="greeting"
      data-tone={tone}
      className={cn('text-tone-ink flex items-start gap-1.5 text-sm font-semibold', className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        {greetingFor(t, fullName)}
        {children && <span className="text-muted-foreground font-medium"> · {children}</span>}
      </span>
    </p>
  )
}

/** The top of a start page: a coloured band that changes with the time of day. */
export function GreetingBand({
  title,
  hint,
  actions,
}: {
  /** The name of the page, for people and screen readers. */
  title: string
  hint?: ReactNode
  actions?: ReactNode
}) {
  const { t } = useTranslation()
  const fullName = useAuthStore((s) => s.user?.fullName)
  const { icon: Icon, tone } = SKY[useDayPart(deviceZone())]
  return (
    <header
      data-testid="greeting"
      data-tone={tone}
      className="bg-tone-light text-tone-ink flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-transparent px-4 py-3.5 sm:px-5"
    >
      <span
        aria-hidden
        className="bg-card flex size-12 shrink-0 items-center justify-center rounded-full"
      >
        <Icon className="size-6" />
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <h1 className="text-xs font-semibold">{title}</h1>
        <p className="font-display text-foreground text-2xl leading-tight font-bold break-words sm:text-[1.75rem]">
          {greetingFor(t, fullName)}
        </p>
        {hint && <div className="mt-0.5 text-sm">{hint}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 print:hidden">{actions}</div>}
    </header>
  )
}
