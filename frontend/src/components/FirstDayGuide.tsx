import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { PageShell } from '@/components/layout/PageShell'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth/store'
import { workHomeOf } from '@/features/auth/workHome'

const READ = 'tazatokri.first-day.'
const TIPS = ['one', 'two', 'three'] as const

function wasRead(id: string): boolean {
  try {
    return localStorage.getItem(READ + id) === '1'
  } catch {
    // Without a memory it would come back on every page.
    return true
  }
}

/** Three short tips for a new worker or rider, on the page where their day starts, until they say they have read them. */
export function FirstDayGuide() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const user = useAuthStore((s) => s.user)
  const id = String(user?.userId ?? '')
  const [readBy, setReadBy] = useState<string | null>(null)
  const home = workHomeOf(user)

  if (!home || home.role === 'OWNER' || home.to !== pathname) return null
  if (readBy === id || wasRead(id)) return null
  const who = home.role === 'DELIVERY' ? 'rider' : 'staff'

  return (
    <PageShell className="pb-0">
      <Panel title={t('firstDay.title')} data-testid="first-day-guide">
        <ol className="grid gap-3 md:grid-cols-3">
          {TIPS.map((tip, i) => (
            <li key={tip} className="flex items-start gap-3 text-sm">
              <span
                aria-hidden
                className="bg-tag text-tag-ink flex size-8 shrink-0 items-center justify-center rounded-full font-bold"
              >
                {i + 1}
              </span>
              <span className="min-w-0 pt-1.5">{t(`firstDay.${who}.${tip}`)}</span>
            </li>
          ))}
        </ol>
        <Button
          type="button"
          className="self-start"
          onClick={() => {
            try {
              localStorage.setItem(READ + id, '1')
            } catch {
              /* private mode: gone for this visit */
            }
            setReadBy(id)
          }}
        >
          {t('firstDay.read')}
        </Button>
      </Panel>
    </PageShell>
  )
}
