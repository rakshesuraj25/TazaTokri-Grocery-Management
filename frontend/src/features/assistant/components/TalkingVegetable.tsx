import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ChevronRight, X } from 'lucide-react'
import { AiMark } from '@/components/AiMark'
import { Button } from '@/components/ui/button'
import { greetingFor } from '@/features/auth/greeting'
import { useAuthStore } from '@/features/auth/store'
import { VegetableFriend, type Gesture } from '@/features/catalog/components/VegetableFriend'
import { useStaffCatalog } from '@/features/catalog/hooks'
import { useDailyPrices } from '@/features/pricing/dailyPrices'
import { useTyped } from '@/hooks/useTyped'
import { useVegetableName } from '@/hooks/useVegetableName'
import { formatQtyWithUnit } from '@/lib/i18nFormatters'
import { formatPrice } from '@/lib/money'
import { openAssistant } from '../hooks'
import { hello, ownerTopics, staffTopics, type Topic, type TopicKind } from '../topics'

/** It goes by itself this long after its last word, and stays longer for who showed interest. */
const LEAVES_AFTER_MS = 18_000
const LEAVES_LATER_MS = 45_000

const GESTURE: Partial<Record<TopicKind, Gesture>> = { HELLO: 'namaste', SELLING_FAST: 'cheer' }
const ABOUT_STOCK: TopicKind[] = ['SELLING_FAST', 'SOLD_OUT', 'LOW_STOCK']

/**
 * A vegetable of the shop comes up at the bottom, waves, and says what is wrong with its own price or stock. The words
 * come from our own numbers, not from the AI. From here it is one tap to the new price, or to the AI for a reason.
 */
export function TalkingVegetable({
  day,
  onGone,
}: {
  day: number
  onGone: (closed: boolean) => void
}) {
  const isOwner = useAuthStore((s) => s.user?.roles.includes('OWNER') ?? false)
  return isOwner ? <OwnerTalk day={day} onGone={onGone} /> : <StaffTalk day={day} onGone={onGone} />
}

function OwnerTalk({ day, onGone }: { day: number; onGone: (closed: boolean) => void }) {
  const daily = useDailyPrices()
  if (daily.isLoading) return null
  return (
    <Talk topics={[...ownerTopics(daily.data?.lines ?? [], day), hello(day)]} onGone={onGone} />
  )
}

function StaffTalk({ day, onGone }: { day: number; onGone: (closed: boolean) => void }) {
  const catalog = useStaffCatalog()
  if (catalog.isLoading) return null
  return <Talk topics={[...staffTopics(catalog.data ?? []), hello(day)]} onGone={onGone} />
}

function Talk({ topics: now, onGone }: { topics: Topic[]; onGone: (closed: boolean) => void }) {
  const { t } = useTranslation()
  const { name } = useVegetableName()
  const user = useAuthStore((s) => s.user)
  const isOwner = user?.roles.includes('OWNER') ?? false
  // The numbers may be fetched again while it speaks; it does not change its mind in the middle of a sentence.
  const [topics] = useState(now)
  const [at, setAt] = useState(0)
  const [isTouched, setIsTouched] = useState(false)
  const friend = useRef<HTMLSpanElement>(null)
  const isLeaving = useRef(false)
  const topic = topics[at]
  const who = topic.vegetable ? name(topic.vegetable) : ''

  const text =
    topic.kind === 'HELLO'
      ? `${greetingFor(t, user?.fullName)}! ${t(isOwner ? 'talking.helloOwner' : 'talking.helloStaff')}`
      : t(`talking.${topic.kind}`, {
          name: who,
          price: formatPrice(topic.price),
          cost: formatPrice(topic.cost),
          suggested: formatPrice(topic.suggested),
          stock: formatQtyWithUnit(topic.stock, topic.vegetable?.baseUnit, t, 1),
        })
  const { shown, isDone } = useTyped(text)

  const leave = useCallback(
    async (closed: boolean) => {
      if (isLeaving.current) return
      isLeaving.current = true
      await flyToAiButton(friend.current)
      onGone(closed)
    },
    [onGone],
  )

  useEffect(() => {
    if (!isDone) return
    const timer = window.setTimeout(
      () => void leave(false),
      isTouched ? LEAVES_LATER_MS : LEAVES_AFTER_MS,
    )
    return () => window.clearTimeout(timer)
  }, [isDone, isTouched, leave])

  const question =
    topic.kind === 'HELLO'
      ? undefined
      : t(
          topic.kind === 'SELLING_FAST'
            ? 'talking.askBuy'
            : ABOUT_STOCK.includes(topic.kind)
              ? 'talking.askStock'
              : 'talking.askPrice',
          { name: who },
        )
  const next =
    topic.kind === 'HELLO'
      ? {
          to: '/staff/quick-entry',
          label: t(isOwner ? 'quickEntry.title' : 'quickEntry.titleStaff'),
        }
      : ABOUT_STOCK.includes(topic.kind)
        ? { to: '/staff/quick-entry?for=stock', label: t('quickEntry.titleStaff') }
        : {
            to: `/staff/quick-entry?for=prices&only=${topic.vegetable?.id}`,
            label: t('talking.newPrice'),
          }

  return (
    <aside
      aria-label={t('talking.label')}
      data-testid="talking-vegetable"
      data-topic={topic.kind}
      onPointerEnter={() => setIsTouched(true)}
      onFocus={() => setIsTouched(true)}
      className="pointer-events-none fixed inset-x-0 bottom-[var(--dock,0px)] z-40 flex justify-end pr-1 pl-3 sm:pr-4 print:hidden"
    >
      <div
        key={at}
        className="bg-card border-border animate-grow-in pointer-events-auto relative mb-9 w-72 min-w-0 origin-bottom-right self-end rounded-2xl rounded-br-md border p-3 shadow-xl [animation-delay:0.75s] sm:mb-14"
      >
        <span
          aria-hidden
          className="bg-card border-border absolute -right-1.5 bottom-3 size-3 rotate-45 border-t border-r"
        />
        <p className="min-h-10 pr-7 text-sm leading-snug font-medium break-words">
          <span aria-hidden>
            {shown}
            {!isDone && (
              <span className="bg-primary ml-0.5 inline-block h-3.5 w-0.5 align-middle" />
            )}
          </span>
          <span className="sr-only" role="status">
            {text}
          </span>
        </p>
        <button
          type="button"
          onClick={() => void leave(true)}
          aria-label={t('talking.close')}
          title={t('talking.close')}
          data-testid="talking-close"
          className="text-muted-foreground hover:bg-secondary absolute top-1 right-1 flex size-9 items-center justify-center rounded-full pointer-coarse:size-11"
        >
          <X className="size-4" aria-hidden />
        </button>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <Button asChild size="sm" onClick={() => onGone(false)}>
            <Link to={next.to} data-testid="talking-do">
              {next.label}
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="pl-1.5"
            data-testid="talking-ask"
            onClick={() => {
              openAssistant(question)
              onGone(false)
            }}
          >
            <AiMark size="sm" isAlive />
            {t('assistant.short')}
          </Button>
          {topics.length > 1 && (
            <button
              type="button"
              onClick={() => {
                setIsTouched(true)
                setAt((at + 1) % topics.length)
              }}
              aria-label={t('talking.next')}
              data-testid="talking-next"
              className="text-muted-foreground hover:bg-secondary money-num ml-auto inline-flex min-h-9 items-center rounded-full pl-1.5 text-xs font-semibold pointer-coarse:min-h-11"
            >
              {at + 1}/{topics.length}
              <ChevronRight className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
      <span
        ref={friend}
        className="relative -mb-0.5 block w-22 shrink-0 self-end sm:w-32"
        style={{ '--look-x': -1 } as CSSProperties}
      >
        <span key={topic.friend} className="animate-friend-enter block">
          <VegetableFriend
            slug={topic.friend}
            photo={`/vegetables/${topic.friend}.jpg`}
            gesture={isDone ? 'rest' : (GESTURE[topic.kind] ?? 'wave')}
            className="w-full"
          />
        </span>
      </span>
    </aside>
  )
}

/** It hops into the place of the tomato button, so everybody sees where to find the AI again. */
async function flyToAiButton(friend: HTMLElement | null): Promise<void> {
  const button = [...document.querySelectorAll<HTMLElement>('[data-testid="assistant-open"]')].find(
    (one) => one.getClientRects().length > 0,
  )
  if (
    !friend ||
    !button ||
    typeof friend.animate !== 'function' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return
  const from = friend.getBoundingClientRect()
  const to = button.getBoundingClientRect()
  const x = to.x + to.width / 2 - (from.x + from.width / 2)
  const y = to.y + to.height / 2 - (from.y + from.height / 2)
  const flight = friend.animate(
    [
      { transform: 'none' },
      { transform: 'translateY(6%) scale(1.08, 0.9)', offset: 0.18 },
      {
        transform: `translate(${x * 0.55}px, ${y * 0.85}px) scale(0.55) rotate(-160deg)`,
        offset: 0.65,
      },
      { transform: `translate(${x}px, ${y}px) scale(0.12) rotate(-360deg)`, opacity: 0.6 },
    ],
    { duration: 800, easing: 'cubic-bezier(0.4, 0, 0.5, 1)', fill: 'forwards' },
  )
  await flight.finished.catch(() => undefined)
  button.animate(
    [
      { transform: 'none' },
      { transform: 'scale(1.18, 0.88)' },
      { transform: 'scale(0.94, 1.1)' },
      { transform: 'none' },
    ],
    { duration: 420, easing: 'ease-out' },
  )
}
