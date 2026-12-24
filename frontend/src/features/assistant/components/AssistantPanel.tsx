import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Send, ShoppingBasket, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useAuthStore } from '@/features/auth/store'
import type { Role } from '@/features/auth/types'
import { ListToBasketDialog } from '@/features/catalog/components/ListToBasketDialog'
import { usePublicVegetables } from '@/features/catalog/hooks'
import type { ListLineDto } from '@/features/catalog/listToBasket'
import { assistantErrorText } from '../errorText'
import { useAskAssistant, useAssistantStatus } from '../hooks'
import type { AssistantTurn } from '../types'

interface Message extends AssistantTurn {
  basket?: ListLineDto[] | null
  failed?: boolean
}

const SUGGESTIONS: Record<Role, string[]> = {
  OWNER: ['assistant.ask.ownerToday', 'assistant.ask.ownerLoss', 'assistant.ask.ownerBuy', 'assistant.ask.ownerMandi'],
  STAFF: ['assistant.ask.staffStock', 'assistant.ask.staffOrders', 'assistant.ask.staffPack'],
  DELIVERY: ['assistant.ask.riderToday', 'assistant.ask.riderCash', 'assistant.ask.riderOtp'],
  CUSTOMER: ['assistant.ask.customerOrder', 'assistant.ask.customerPrice', 'assistant.ask.customerList', 'assistant.ask.customerDelivery'],
}

/**
 * Phase 5.7–5.11: one assistant for everyone; the server decides what it may read from the login's role.
 * Mounted once per layout and opened with openAssistant(). It only reads: it never changes anything.
 */
export function AssistantPanel() {
  const { t, i18n } = useTranslation()
  const status = useAssistantStatus()
  const activeRole = useAuthStore((s) => s.activeRole)
  const ask = useAskAssistant()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [basket, setBasket] = useState<ListLineDto[] | null>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const role = status.data?.role ?? activeRole ?? 'CUSTOMER'
  const catalog = usePublicVegetables()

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
      { question: q, lang: i18n.resolvedLanguage ?? i18n.language ?? 'en', role: activeRole, history },
      {
        onSuccess: (a) => setMessages((m) => [...m, { role: 'model', text: a.text, basket: a.basket }]),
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
            <SheetTitle className="flex items-center gap-2 text-lg">
              <Sparkles className="text-primary size-5" aria-hidden />
              {t('assistant.title')}
            </SheetTitle>
            <SheetDescription className="text-xs">{t('assistant.subtitle')}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-2" data-testid="assistant-suggestions">
                <p className="text-muted-foreground text-sm">{t('assistant.tryAsking')}</p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS[role].map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => send(t(key))}
                      className="border-border bg-card hover:bg-secondary min-h-11 rounded-full border px-3 py-2 text-left text-sm"
                    >
                      {t(key)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  data-testid={m.role === 'user' ? 'assistant-question' : 'assistant-answer'}
                  className={
                    m.role === 'user'
                      ? 'bg-primary text-primary-foreground max-w-[85%] rounded-2xl rounded-br-sm px-3 py-2 text-sm break-words whitespace-pre-wrap'
                      : `max-w-[90%] rounded-2xl rounded-bl-sm px-3 py-2 text-sm break-words whitespace-pre-wrap ${
                          m.failed ? 'bg-tomato-light text-tomato' : 'bg-secondary text-secondary-foreground'
                        }`
                  }
                >
                  {m.text}
                  {m.basket && m.basket.some((l) => l.vegetableId != null) && (
                    <Button
                      type="button"
                      size="sm"
                      className="mt-2 min-h-11 w-full"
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
                </div>
              </div>
            ))}
            {ask.isPending && (
              <p className="text-muted-foreground text-sm" data-testid="assistant-thinking">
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
                className="border-input bg-card min-h-11 flex-1 resize-none rounded-xl border px-3 py-2 text-sm"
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
            <p className="text-muted-foreground text-[11px]" data-testid="assistant-remaining">
              {remaining > 0 ? t('assistant.remaining', { count: remaining }) : t('assistant.limitReached')}
            </p>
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
