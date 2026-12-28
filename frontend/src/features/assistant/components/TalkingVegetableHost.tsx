import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { todayIST } from '@/lib/dates'
import { isQuietPage, useAssistantStatus, useTalking } from '../hooks'

const TalkingVegetable = lazy(() =>
  import('./TalkingVegetable').then((file) => ({ default: file.TalkingVegetable })),
)

const APPEARS_AFTER_MS = 2500
/** Somebody is busy with a window or a form: it looks again a little later. */
const TRIES_AGAIN_MS = 5000

const SHOWN = 'tazatokri.talking.shown'
const CLOSED_ON = 'tazatokri.talking.closed'

function mayAppear(): boolean {
  try {
    return !sessionStorage.getItem(SHOWN) && localStorage.getItem(CLOSED_ON) !== todayIST()
  } catch {
    return false
  }
}

const isSomebodyBusy = () =>
  document.querySelector('[role="dialog"]') !== null ||
  ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName ?? '')

/** Once each time the app is opened, a vegetable comes up and speaks. Closed with the cross, it stays away for the day. */
export function TalkingVegetableHost() {
  const { pathname } = useLocation()
  const isOn = useAssistantStatus().data?.enabled ?? false
  const [isThere, setIsThere] = useState(false)
  const isQuiet = isQuietPage(pathname)
  const isTalking = isThere && !isQuiet
  useEffect(() => {
    useTalking.setState({ isTalking })
    return () => useTalking.setState({ isTalking: false })
  }, [isTalking])

  useEffect(() => {
    if (!isOn || isQuiet || isThere || !mayAppear()) return
    let timer = window.setTimeout(function look() {
      if (isSomebodyBusy()) {
        timer = window.setTimeout(look, TRIES_AGAIN_MS)
        return
      }
      sessionStorage.setItem(SHOWN, '1')
      setIsThere(true)
    }, APPEARS_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [isOn, isQuiet, isThere, pathname])

  if (!isTalking) return null
  return (
    <ErrorBoundary fallback={null}>
      <Suspense fallback={null}>
        <TalkingVegetable
          day={Number(todayIST().replaceAll('-', ''))}
          onGone={(closed) => {
            setIsThere(false)
            if (closed) localStorage.setItem(CLOSED_ON, todayIST())
          }}
        />
      </Suspense>
    </ErrorBoundary>
  )
}
