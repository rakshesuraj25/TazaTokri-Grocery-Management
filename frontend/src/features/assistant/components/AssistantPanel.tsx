import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import {
  BookOpen,
  ClipboardList,
  ListChecks,
  Mic,
  Send,
  ShoppingBasket,
  Square,
  SquarePen,
} from 'lucide-react'
import { AiMark } from '@/components/AiMark'
import { TEXTAREA_CLASS } from '@/components/formStyles'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { greetingFor } from '@/features/auth/greeting'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { ListToBasketDialog } from '@/features/catalog/components/ListToBasketDialog'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { usePublicVegetables } from '@/features/catalog/hooks'
import type { ListLineDto } from '@/features/catalog/listToBasket'
import type { PurchasePrefill } from '@/features/inventory/buyListApi'
import { useSpeech, useSpeechLanguage } from '@/hooks/useSpeech'
import { useTyped } from '@/hooks/useTyped'
import { formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { assistantErrorText } from '../errorText'
import { askedWith, OPEN_ASSISTANT, useAskAssistant, useAssistantStatus } from '../hooks'
import type { AssistantPriceLine, AssistantPurchaseForm, AssistantTurn } from '../types'

interface Message extends AssistantTurn {
  basket?: ListLineDto[] | null
  forms?: AssistantPurchaseForm[] | null
  prices?: AssistantPriceLine[] | null
  sources?: string[]
  next?: string[]
  failed?: boolean
}

const SUGGESTIONS: Record<Role, string[]> = {
  OWNER: [
    'assistant.ask.ownerToday',
    'assistant.ask.ownerPrices',
    'assistant.ask.stockCame',
    'assistant.ask.ownerLoss',
    'assistant.ask.ownerForm',
    'assistant.ask.ownerMandi',
    'assistant.ask.guideRefund',
  ],
  STAFF: [
    'assistant.ask.staffStock',
    'assistant.ask.stockCame',
    'assistant.ask.staffOrders',
    'assistant.ask.staffPack',
    'assistant.ask.guideWrongBill',
  ],
  DELIVERY: ['assistant.ask.riderToday', 'assistant.ask.riderCash', 'assistant.ask.riderOtp'],
  CUSTOMER: [
    'assistant.ask.customerOrder',
    'assistant.ask.customerPrice',
    'assistant.ask.customerList',
    'assistant.ask.customerDelivery',
  ],
}

/**
 * Phase 5.7–5.11: one assistant for everyone; the server decides what it may read from the login's role.
 * Mounted once per layout (see AssistantHost) and opened with openAssistant(). It only reads: it can
 * fill in a purchase form or new prices, but a person has to open, check and save them.
 */
export function AssistantPanel({
  startOpen = false,
  startWith,
}: {
  startOpen?: boolean
  /** Asked at once when the panel opens for the first time. */
  startWith?: string
}) {
  const { t, i18n } = useTranslation()
  const status = useAssistantStatus()
  const activeRole = useAuthStore((s) => s.activeRole)
  const fullName = useAuthStore((s) => s.user?.fullName)
  const ask = useAskAssistant()
  const navigate = useNavigate()
  const [open, setOpen] = useState(startOpen)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [basket, setBasket] = useState<ListLineDto[] | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const role = status.data?.role ?? activeRole ?? 'CUSTOMER'
  // Prices are only needed once an answer holds a shopping list.
  const catalog = usePublicVegetables(messages.some((m) => m.basket?.length))

  const [language] = useSpeechLanguage(i18n.resolvedLanguage ?? i18n.language ?? 'mr')
  // What was said is put into the box, so it can be read once more before it is sent.
  const speech = useSpeech((said) =>
    setDraft((now) => [now.trim(), said].filter(Boolean).join(' ')),
  )

  // In braces: new browsers give a promise back, and an effect may only return its own clean-up.
  const scrollToEnd = () => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }
  useEffect(() => {
    if (messages.length) scrollToEnd()
  }, [messages, ask.isPending])

  const send = (question: string) => {
    const q = question.trim()
    if (!q || ask.isPending) return
    const history: AssistantTurn[] = messages
      .filter((m) => !m.failed)
      .slice(-6)
      .map(({ role: r, text }) => ({ role: r, text }))
    setMessages((m) => [...m, { role: 'user', text: q }])
    setDraft('')
    ask.mutate(
      {
        question: q,
        lang: i18n.resolvedLanguage ?? i18n.language ?? 'en',
        role: activeRole,
        history,
      },
      {
        onSuccess: (a) =>
          setMessages((m) => [
            ...m,
            {
              role: 'model',
              text: a.text,
              basket: a.basket,
              forms: a.forms,
              prices: a.prices,
              sources: a.sources,
              next: a.next,
            },
          ]),
        onError: (err) => {
          // The unanswered question is marked too, so it is not sent again as part of the chat so far.
          setMessages((m) => [
            ...m.map((x, i) => (i === m.length - 1 ? { ...x, failed: true } : x)),
            { role: 'model', text: assistantErrorText(t, err), failed: true },
          ])
          // Keep the question, so asking again is one tap.
          setDraft((d) => d || q)
        },
      },
    )
  }

  // Asked from outside this window, for example by the talking vegetable.
  const sendNow = useRef(send)
  useEffect(() => {
    sendNow.current = send
  })
  useEffect(() => {
    const onOpen = (event: Event) => {
      setOpen(true)
      const question = askedWith(event)
      if (question) sendNow.current(question)
    }
    window.addEventListener(OPEN_ASSISTANT, onOpen)
    return () => window.removeEventListener(OPEN_ASSISTANT, onOpen)
  }, [])
  const isEnabled = status.data?.enabled ?? false
  const hasStarted = useRef(false)
  useEffect(() => {
    if (!startWith || !isEnabled || hasStarted.current) return
    const timer = window.setTimeout(() => {
      hasStarted.current = true
      sendNow.current(startWith)
    })
    return () => window.clearTimeout(timer)
  }, [startWith, isEnabled])

  if (!status.data?.enabled) return null

  const openPrices = (prices: AssistantPriceLine[]) => {
    setOpen(false)
    navigate('/staff/quick-entry?for=prices', { state: { prices } })
  }

  const openForm = (form: AssistantPurchaseForm) => {
    const prefill: PurchasePrefill = {
      supplierId: form.supplierId,
      items: form.items.map((i) => ({
        vegetableId: i.vegetableId,
        quantity: formatQty(i.quantity),
        ratePerUnit: i.rate != null ? String(i.rate) : '',
      })),
    }
    setOpen(false)
    navigate('/staff/purchases/new', { state: { buyListPrefill: prefill } })
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    send(draft)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      send(draft)
    }
  }

  const remaining = ask.data?.remainingToday ?? status.data.remainingToday
  const last = messages.at(-1)
  // The AI's own ideas for what to ask now; without them, the usual questions that were not asked yet.
  const asked = new Set(messages.map((m) => m.text))
  const usual = SUGGESTIONS[role].map((key) => t(key)).filter((question) => !asked.has(question))
  const nextQuestions =
    last?.role === 'model' && !last.failed && !ask.isPending && remaining > 0
      ? last.next?.length
        ? last.next
        : usual.slice(0, 2)
      : []

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 p-0 sm:max-w-md"
          data-testid="assistant-panel"
        >
          <SheetHeader className="border-border border-b px-4 pt-4 pr-14 pb-3 text-left">
            <div className="flex items-start gap-3">
              <AiMark size="lg" isAlive />
              <div className="min-w-0">
                <SheetTitle className="text-lg leading-tight">{t('assistant.title')}</SheetTitle>
                <SheetDescription className="text-sm leading-snug">
                  {t('assistant.subtitle')}
                </SheetDescription>
              </div>
            </div>
          </SheetHeader>

          <div
            className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4"
            aria-live="polite"
          >
            {messages.length === 0 && (
              <div className="space-y-2" data-testid="assistant-suggestions">
                <div className="flex items-end gap-1">
                  <VegetableFriend slug="tomato" gesture="wave" className="w-24 shrink-0" />
                  <p className="bg-surface-subtle mb-7 min-w-0 rounded-2xl rounded-bl-sm px-3.5 py-2 text-sm leading-snug font-medium break-words">
                    {greetingFor(t, fullName)}! {t('assistant.tryAsking')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS[role].map((key) => (
                    <QuestionButton key={key} question={t(key)} onAsk={send} />
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cn('flex gap-2', m.role === 'user' && 'justify-end')}>
                {m.role === 'model' && <AiMark size="sm" className="mt-1.5" />}
                <div
                  data-testid={m.role === 'user' ? 'assistant-question' : 'assistant-answer'}
                  className={cn(
                    'max-w-[85%] min-w-0 rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap',
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-br-sm'
                      : m.failed
                        ? 'bg-tomato-light text-tomato rounded-tl-sm'
                        : 'bg-surface-subtle rounded-tl-sm',
                  )}
                >
                  {m.role === 'model' && !m.failed ? (
                    <AnswerText text={m.text} onGrow={i === messages.length - 1 && scrollToEnd} />
                  ) : (
                    m.text
                  )}
                  {m.basket && m.basket.some((l) => l.vegetableId != null) && (
                    <Button
                      type="button"
                      className="mt-2 w-full"
                      onClick={() => {
                        setOpen(false)
                        setBasket(m.basket ?? null)
                      }}
                      data-testid="assistant-basket"
                    >
                      <ShoppingBasket className="size-4" aria-hidden />
                      {t('assistant.checkBasket')}
                    </Button>
                  )}
                  {!!m.prices?.length && (
                    <Button
                      type="button"
                      className="mt-2 h-auto min-h-11 w-full py-2 whitespace-normal"
                      onClick={() => openPrices(m.prices!)}
                      data-testid="assistant-prices"
                    >
                      <ListChecks className="size-4" aria-hidden />
                      {t('assistant.checkPrices', { count: m.prices.length })}
                    </Button>
                  )}
                  {m.forms?.map((form) => (
                    <Button
                      key={form.supplierId ?? 'none'}
                      type="button"
                      variant="outline"
                      className="mt-2 h-auto min-h-11 w-full py-2 whitespace-normal"
                      onClick={() => openForm(form)}
                      data-testid="assistant-form"
                    >
                      <ClipboardList className="size-4" aria-hidden />
                      {form.supplierName
                        ? t('assistant.openForm', {
                            supplier: form.supplierName,
                            count: form.items.length,
                          })
                        : t('assistant.openFormNoSupplier', { count: form.items.length })}
                    </Button>
                  ))}
                  {!!m.sources?.length && (
                    <span
                      className="text-muted-foreground mt-2 flex items-start gap-1.5 border-t pt-2 text-xs"
                      data-testid="assistant-sources"
                    >
                      <BookOpen className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                      {t('assistant.fromGuide', { titles: m.sources.join(', ') })}
                    </span>
                  )}
                </div>
              </div>
            ))}
            {nextQuestions.length > 0 && (
              <div className="space-y-2 pl-9" data-testid="assistant-next">
                <p className="text-muted-foreground text-xs font-semibold">
                  {t('assistant.askNext')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {nextQuestions.map((question) => (
                    <QuestionButton key={question} question={question} onAsk={send} />
                  ))}
                </div>
              </div>
            )}
            {ask.isPending && (
              <p
                className="text-muted-foreground flex items-center gap-2 text-sm"
                data-testid="assistant-thinking"
              >
                <AiMark size="sm" isAlive />
                {t('assistant.thinking')}
                <span aria-hidden className="flex items-center gap-1 pt-1">
                  {[0, 1, 2].map((dot) => (
                    <span
                      key={dot}
                      className="bg-primary animate-dot size-1.5 rounded-full"
                      style={{ animationDelay: `${dot * 0.16}s` }}
                    />
                  ))}
                </span>
              </p>
            )}
            <div ref={endRef} />
          </div>

          <form onSubmit={onSubmit} className="border-border space-y-1.5 border-t p-3">
            <div className="flex items-end gap-2">
              <label htmlFor="assistant-input" className="sr-only">
                {t('assistant.placeholder')}
              </label>
              <textarea
                id="assistant-input"
                data-testid="assistant-input"
                rows={2}
                maxLength={500}
                value={speech.isListening && speech.hearing ? speech.hearing : draft}
                readOnly={speech.isListening}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={
                  speech.isListening ? t('assistant.listening') : t('assistant.placeholder')
                }
                className={cn(
                  TEXTAREA_CLASS,
                  'flex-1 resize-none px-3 py-2',
                  speech.isListening && 'border-tomato ring-tomato/20 ring-3',
                )}
              />
              {speech.isSupported && (
                <Button
                  type="button"
                  size="icon"
                  variant={speech.isListening ? 'destructive' : 'outline'}
                  className="size-11 shrink-0"
                  aria-pressed={speech.isListening}
                  aria-label={t(speech.isListening ? 'quickEntry.stop' : 'assistant.speak')}
                  title={t(speech.isListening ? 'quickEntry.stop' : 'assistant.speak')}
                  onClick={() => (speech.isListening ? speech.stop() : speech.start(language))}
                  data-testid="assistant-speak"
                >
                  {speech.isListening ? (
                    <Square className="fill-current" aria-hidden />
                  ) : (
                    <Mic aria-hidden />
                  )}
                </Button>
              )}
              <Button
                type="submit"
                size="icon"
                className="size-11 shrink-0"
                disabled={!draft.trim() || ask.isPending || remaining <= 0}
                aria-label={t('assistant.send')}
                data-testid="assistant-send"
              >
                <Send className="size-4" aria-hidden />
              </Button>
            </div>
            {speech.problem && (
              <p role="alert" className="text-tomato text-xs">
                {t(`quickEntry.speech.${speech.problem}`)}
              </p>
            )}
            <div className="flex min-h-6 items-center justify-between gap-2">
              <p className="text-muted-foreground text-xs" data-testid="assistant-remaining">
                {remaining > 0
                  ? t('assistant.remaining', { count: remaining })
                  : t('assistant.limitReached')}
              </p>
              {messages.length > 0 && !ask.isPending && (
                <button
                  type="button"
                  onClick={() => setMessages([])}
                  className="text-primary inline-flex min-h-6 items-center gap-1.5 text-xs font-semibold hover:underline"
                >
                  <SquarePen className="size-3.5" aria-hidden />
                  {t('assistant.newChat')}
                </button>
              )}
            </div>
          </form>
        </SheetContent>
      </Sheet>
      {basket !== null && (
        <ListToBasketDialog
          open
          onOpenChange={(next) => {
            if (!next) setBasket(null)
          }}
          catalog={catalog.data ?? []}
          initialLines={basket}
        />
      )}
    </>
  )
}

/** A question that is asked with one tap. */
function QuestionButton({
  question,
  onAsk,
}: {
  question: string
  onAsk: (question: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => onAsk(question)}
      className="border-border bg-card hover:border-primary/50 hover:bg-secondary min-h-11 rounded-2xl border px-3.5 py-2 text-left text-sm font-medium transition-colors"
    >
      {question}
    </button>
  )
}

/** An answer is written out quickly, not all at once, so the eye can follow it. Screen readers get it whole. */
function AnswerText({ text, onGrow }: { text: string; onGrow: (() => void) | false }) {
  const { shown, isDone } = useTyped(text, { isOn: onGrow !== false, mostMs: 1500 })
  const grow = useRef(onGrow)
  useEffect(() => {
    if (grow.current) grow.current()
  }, [shown])
  if (isDone) return text
  return (
    <>
      <span aria-hidden>{shown}</span>
      <span className="sr-only">{text}</span>
    </>
  )
}
