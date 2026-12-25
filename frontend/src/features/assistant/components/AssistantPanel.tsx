import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { BookOpen, ClipboardList, Send, ShoppingBasket, SquarePen } from 'lucide-react'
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
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { ListToBasketDialog } from '@/features/catalog/components/ListToBasketDialog'
import { usePublicVegetables } from '@/features/catalog/hooks'
import type { ListLineDto } from '@/features/catalog/listToBasket'
import type { PurchasePrefill } from '@/features/inventory/buyListApi'
import { formatQty } from '@/lib/money'
import { cn } from '@/lib/utils'
import { assistantErrorText } from '../errorText'
import { useAskAssistant, useAssistantStatus } from '../hooks'
import type { AssistantPurchaseForm, AssistantTurn } from '../types'

interface Message extends AssistantTurn {
  basket?: ListLineDto[] | null
  forms?: AssistantPurchaseForm[] | null
  sources?: string[]
  failed?: boolean
}

const SUGGESTIONS: Record<Role, string[]> = {
  OWNER: [
    'assistant.ask.ownerToday',
    'assistant.ask.ownerLoss',
    'assistant.ask.ownerBuy',
    'assistant.ask.ownerForm',
    'assistant.ask.ownerMandi',
    'assistant.ask.guideRefund',
  ],
  STAFF: [
    'assistant.ask.staffStock',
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
 * fill in a purchase form, but a person has to open, check and save it.
 */
export function AssistantPanel({ startOpen = false }: { startOpen?: boolean }) {
  const { t, i18n } = useTranslation()
  const status = useAssistantStatus()
  const activeRole = useAuthStore((s) => s.activeRole)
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

  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener('tazatokri:open-assistant', onOpen)
    return () => window.removeEventListener('tazatokri:open-assistant', onOpen)
  }, [])

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' })
  }, [messages, ask.isPending])

  if (!status.data?.enabled) return null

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
            { role: 'model', text: a.text, basket: a.basket, forms: a.forms, sources: a.sources },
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
              <AiMark size="lg" />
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
                <p className="text-muted-foreground text-sm">{t('assistant.tryAsking')}</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS[role].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => send(t(key))}
                      className="border-border bg-card hover:border-primary/50 hover:bg-secondary min-h-11 rounded-2xl border px-3.5 py-2 text-left text-sm font-medium transition-colors"
                    >
                      {t(key)}
                    </button>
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
                  {m.text}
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
            {ask.isPending && (
              <p
                className="text-muted-foreground flex items-center gap-2 text-sm"
                data-testid="assistant-thinking"
              >
                <AiMark size="sm" className="animate-pulse motion-reduce:animate-none" />
                {t('assistant.thinking')}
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
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder={t('assistant.placeholder')}
                className={cn(TEXTAREA_CLASS, 'flex-1 resize-none px-3 py-2')}
              />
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
