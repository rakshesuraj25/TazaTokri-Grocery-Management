import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, CircleAlert, CircleSlash, Play, Square } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AiMark } from '@/components/AiMark'
import { Panel } from '@/components/Panel'
import { useAssistantStatus } from '../hooks'
import { questionCheckApi, type CheckQuestion, type CheckResult } from '../questionCheck'

/** One question needs about two calls to Google, and the free plan allows only a few calls a minute. */
const GAP_MS = 10_000
/** When Google says it is busy, wait this long and try the same question once more. */
const BUSY_MS = 40_000

type Outcome = CheckResult | 'NOT_ASKED'

/** Owner only: asks the assistant a fixed set of questions and shows which answers were right. */
export function QuestionCheckCard({ gapMs = GAP_MS, busyMs = BUSY_MS }) {
  const { t } = useTranslation()
  const status = useAssistantStatus()
  const on = status.data?.enabled === true
  const list = useQuery({
    queryKey: ['assistant', 'question-check'],
    queryFn: () => questionCheckApi.questions(),
    enabled: on,
    staleTime: Infinity,
    retry: false,
  })
  const [outcomes, setOutcomes] = useState<Record<string, Outcome>>({})
  const [now, setNow] = useState<number | null>(null)
  // Counts up on every start, stop and when the page closes, so an old run knows it must end.
  const run = useRef(0)
  useEffect(() => () => void run.current++, [])

  if (!on || !list.data?.length) return null
  const questions = list.data
  const running = now !== null
  const done = questions.filter((q) => outcomes[q.id])
  const right = done.filter((q) => isRight(outcomes[q.id])).length

  const start = async () => {
    const mine = ++run.current
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    setOutcomes({})
    for (const [i, q] of questions.entries()) {
      setNow(i + 1)
      let outcome: Outcome = 'NOT_ASKED'
      for (const wait of [busyMs, 0]) {
        try {
          outcome = await questionCheckApi.run(q.id)
          break
        } catch {
          await pause(wait)
          if (mine !== run.current) return
        }
      }
      if (mine !== run.current) return
      setOutcomes((before) => ({ ...before, [q.id]: outcome }))
      if (i < questions.length - 1) await pause(gapMs)
      if (mine !== run.current) return
    }
    setNow(null)
  }

  const stop = () => {
    run.current++
    setNow(null)
  }

  return (
    <Panel
      title={t('assistantCheck.title')}
      description={t('assistantCheck.desc', { count: questions.length })}
      icon={<AiMark />}
      data-testid="question-check"
    >
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" onClick={() => (running ? stop() : void start())}>
          {running ? <Square aria-hidden /> : <Play aria-hidden />}
          {running ? t('assistantCheck.stop') : t('assistantCheck.start')}
        </Button>
        <p className="text-sm font-medium" role="status">
          {running
            ? t('assistantCheck.progress', { now, count: questions.length })
            : done.length > 0 && t('assistantCheck.score', { right, count: done.length })}
        </p>
      </div>
      <p className="text-muted-foreground text-sm">
        {t('assistantCheck.cost', {
          count: questions.length,
          minutes: Math.max(1, Math.round((questions.length * (gapMs + 4000)) / 60_000)),
        })}
      </p>
      {done.length > 0 && (
        <ul className="divide-border/70 divide-y">
          {done.map((q) => (
            <OutcomeRow key={q.id} question={q} outcome={outcomes[q.id]!} />
          ))}
        </ul>
      )}
    </Panel>
  )
}

function isRight(outcome: Outcome | undefined): boolean {
  return outcome !== undefined && outcome !== 'NOT_ASKED' && outcome.ok
}

function OutcomeRow({ question, outcome }: { question: CheckQuestion; outcome: Outcome }) {
  const { t } = useTranslation()
  const asked = outcome !== 'NOT_ASKED'
  const ok = isRight(outcome)
  const Icon = !asked ? CircleSlash : ok ? CheckCircle2 : CircleAlert
  const label = !asked
    ? t('assistantCheck.notAsked')
    : t(ok ? 'assistantCheck.right' : 'assistantCheck.wrong')

  return (
    <li className="flex items-start gap-2.5 py-2 text-sm" data-testid={`check-${question.id}`}>
      <Icon
        role="img"
        aria-label={label}
        className={
          !asked
            ? 'text-muted-foreground mt-0.5 size-4 shrink-0'
            : ok
              ? 'text-primary mt-0.5 size-4 shrink-0'
              : 'text-tomato mt-0.5 size-4 shrink-0'
        }
      />
      <div className="min-w-0">
        <p className="font-medium break-words" lang={question.lang}>
          {question.question}
        </p>
        {!asked && <p className="text-muted-foreground">{label}</p>}
        {asked && !ok && outcome.problem && (
          <>
            <p className="text-tomato">{t(`assistantCheck.problem.${outcome.problem}`)}</p>
            <p className="text-muted-foreground break-words" lang={question.lang}>
              {outcome.answer}
            </p>
          </>
        )}
      </div>
    </li>
  )
}
