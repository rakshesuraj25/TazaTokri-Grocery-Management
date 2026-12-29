import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, CircleHelp, Mic, Square } from 'lucide-react'
import { AiMark } from '@/components/AiMark'
import { TEXTAREA_CLASS } from '@/components/formStyles'
import { Button } from '@/components/ui/button'
import { SPEECH_LANGUAGES, useSpeech, useSpeechLanguage } from '@/hooks/useSpeech'
import { cn } from '@/lib/utils'
import type { EntryKind, Reading } from '../reader'

/** Each language by its own name, whatever language the app is in. */
const LANGUAGE_NAME = { mr: 'मराठी', hi: 'हिंदी', en: 'English' } as const

interface EntryBoxProps {
  /** Which words it shows. City prices are read like our own prices. */
  kind: EntryKind | 'city'
  text: string
  reading: Reading
  onChange: (text: string) => void
  /** Puts what was read on the board and keeps only what was not understood. */
  onTake: (text?: string) => void
  /** Null when the assistant is off. */
  onAskAi: (() => void) | null
  isAsking: boolean
  /** What the AI said when it filled in nothing. */
  answer: string | null
  children?: ReactNode
}

/** One box for typing, pasting and speaking. What it understands shows on the board at once. */
export function EntryBox({
  kind,
  text,
  reading,
  onChange,
  onTake,
  onAskAi,
  isAsking,
  answer,
  children,
}: EntryBoxProps) {
  const { t, i18n } = useTranslation()
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const [language, setLanguage] = useSpeechLanguage(i18n.resolvedLanguage ?? i18n.language ?? 'mr')
  const speech = useSpeech((said) => onTake([text.trim(), said].filter(Boolean).join('\n')))
  const { entries, unread, tail } = reading
  const isUnclear = unread.length > 0 || (entries.length === 0 && tail.split(' ').length > 2)

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || entries.length === 0) return
    event.preventDefault()
    onTake()
  }

  return (
    <div className="space-y-2.5">
      <div className="flex items-stretch gap-2">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={id} className="sr-only">
            {t(`quickEntry.${kind}.box`)}
          </label>
          <textarea
            ref={box}
            id={id}
            rows={2}
            value={speech.isListening && speech.hearing ? speech.hearing : text}
            readOnly={speech.isListening}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            enterKeyHint="done"
            autoComplete="off"
            placeholder={
              speech.isListening ? t('quickEntry.listening') : t(`quickEntry.${kind}.example`)
            }
            data-testid="entry-text"
            className={cn(
              TEXTAREA_CLASS,
              'block h-full min-h-19 resize-none text-base sm:text-base',
              speech.isListening && 'border-tomato ring-tomato/20 ring-3',
            )}
          />
        </div>
        {speech.isSupported && (
          <button
            type="button"
            onClick={() => (speech.isListening ? speech.stop() : speech.start(language))}
            aria-pressed={speech.isListening}
            data-testid="entry-speak"
            className={cn(
              'relative flex w-19 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-1 text-xs leading-tight font-bold text-white transition-colors',
              speech.isListening
                ? 'bg-tomato'
                : 'bg-primary hover:bg-primary/90 text-primary-foreground',
            )}
          >
            {speech.isListening && (
              <span
                aria-hidden
                className="bg-tomato animate-halo absolute inset-0 rounded-xl motion-reduce:hidden"
              />
            )}
            {speech.isListening ? (
              <Square className="relative size-6 fill-current" aria-hidden />
            ) : (
              <Mic className="relative size-7" aria-hidden />
            )}
            <span className="relative">
              {t(speech.isListening ? 'quickEntry.stop' : 'quickEntry.speak')}
            </span>
          </button>
        )}
      </div>

      {speech.isSupported && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <div role="radiogroup" aria-label={t('quickEntry.speakIn')} className="flex gap-1">
            {SPEECH_LANGUAGES.map((code) => (
              <button
                key={code}
                type="button"
                role="radio"
                lang={code}
                aria-checked={code === language}
                disabled={speech.isListening}
                onClick={() => setLanguage(code)}
                className={cn(
                  'min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors pointer-coarse:min-h-11',
                  code === language
                    ? 'border-primary bg-sage text-primary'
                    : 'border-border text-muted-foreground hover:bg-secondary',
                )}
              >
                {LANGUAGE_NAME[code]}
              </button>
            ))}
          </div>
          {speech.isListening && (
            <p className="text-muted-foreground min-w-40 flex-1 text-xs leading-snug">
              {t('quickEntry.speechNote')}
            </p>
          )}
        </div>
      )}
      {speech.problem && (
        <p role="alert" className="bg-tomato-light text-tomato rounded-lg px-3 py-2 text-sm">
          {t(`quickEntry.speech.${speech.problem}`)}
        </p>
      )}

      {(entries.length > 0 || isUnclear) && (
        <div className="flex flex-wrap items-center gap-2" aria-live="polite">
          {entries.length > 0 && (
            <Button type="button" size="sm" onClick={() => onTake()} data-testid="entry-take">
              <Check aria-hidden />
              {t('quickEntry.take', { count: entries.length })}
            </Button>
          )}
          {unread.length > 0 && (
            <p
              className="text-turmeric-foreground bg-turmeric-light flex min-w-0 items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-sm"
              data-testid="entry-unread"
            >
              <CircleHelp className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span className="min-w-0 break-words">
                {t('quickEntry.unread', { words: unread.join(' · ') })}
              </span>
            </p>
          )}
          {isUnclear && onAskAi && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={isAsking}
              onClick={onAskAi}
              data-testid="entry-ask-ai"
              className="h-auto min-h-9 py-1.5 whitespace-normal pointer-coarse:min-h-11"
            >
              {!isAsking && <AiMark size="sm" />}
              {t(isAsking ? 'quickEntry.asking' : 'quickEntry.askAi')}
            </Button>
          )}
        </div>
      )}
      {answer && (
        <p
          role="status"
          className="bg-surface-subtle flex items-start gap-2 rounded-lg px-3 py-2 text-sm whitespace-pre-wrap"
        >
          <AiMark size="sm" />
          <span className="min-w-0 break-words">{answer}</span>
        </p>
      )}
      {/* While somebody types, only what was understood counts. */}
      {!text.trim() && !speech.isListening && children}
    </div>
  )
}
