import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '@/features/auth/store'
import { assistantErrorText } from '@/features/assistant/errorText'
import { useAskAssistant, useAssistantStatus } from '@/features/assistant/hooks'
import type { AssistantAnswer } from '@/features/assistant/types'
import type { StaffCatalogItem } from '@/features/catalog/types'
import { matchesVegetableSearch } from '@/utils/vegetable-search'
import { createReader, type EntryKind, type Reading } from './reader'

/** What the assistant is asked when our own rules could not read the words. */
const REQUEST: Record<EntryKind, string> = {
  prices: 'Prepare these new prices',
  stock: 'Prepare a purchase form for the stock that came',
}

/**
 * The text in the box: read at once by our own rules on this device, and only on a press by the AI. The board shows
 * what was found, or what is being looked for.
 */
export function useEntryText(
  kind: EntryKind,
  vegetables: StaffCatalogItem[],
  onRead: (reading: Reading) => void,
  /** Gives back false when the AI filled in nothing. The second part is what our own rules read in the same words. */
  onAnswer: (answer: AssistantAnswer, reading: Reading) => boolean,
) {
  const { t, i18n } = useTranslation()
  const role = useAuthStore((s) => s.activeRole)
  const status = useAssistantStatus()
  const ask = useAskAssistant()
  const [text, setText] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const read = useMemo(() => createReader(vegetables), [vegetables])
  const reading = useMemo(() => read(text, kind), [read, text, kind])

  const found = useMemo(() => {
    const ids = new Set(reading.entries.map(({ id }) => id))
    if (ids.size === 0 && !reading.tail) return null
    return vegetables.filter(
      (vegetable) =>
        ids.has(Number(vegetable.id)) ||
        (reading.tail !== '' && matchesVegetableSearch(vegetable, reading.tail)),
    )
  }, [vegetables, reading])

  return {
    text,
    reading,
    found,
    answer,
    isAsking: ask.isPending,
    change: (next: string) => {
      setText(next)
      setAnswer(null)
    },
    /** Hands over what was understood; the rest stays in the box. */
    take: (whole: string = text) => {
      const result = read(whole, kind)
      setAnswer(null)
      onRead(result)
      setText([...result.unread, result.tail].filter(Boolean).join('\n'))
    },
    askAi: status.data?.enabled
      ? () => {
          setAnswer(null)
          ask.mutate(
            {
              question: `${REQUEST[kind]}: "${text.trim()}"`.slice(0, 500),
              lang: i18n.resolvedLanguage ?? i18n.language,
              role,
              history: [],
            },
            {
              onSuccess: (reply) => {
                if (onAnswer(reply, reading)) setText('')
                // Also when it filled something in: it says what it had to leave out.
                setAnswer(reply.text)
              },
              onError: (error) => setAnswer(assistantErrorText(t, error)),
            },
          )
        }
      : null,
  }
}
