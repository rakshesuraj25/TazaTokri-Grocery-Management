import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import i18n from '@/i18n'
import { captureFrontendError } from '@/lib/sentry'

interface Props {
  children: ReactNode
  /** What to show instead; `null` for a part that may simply be missing. */
  fallback?: ReactNode
  /** The page's address: when it changes, the error goes away and the new page gets its chance. */
  resetKey?: string
}

interface State {
  error: Error | null
}

/** What browsers say when a page's own file cannot be fetched. */
const PAGE_FILE_MISSING =
  /dynamically imported module|importing a module script failed|unable to preload/i
const RELOADED_AT = 'tazatokri-reloaded-at'

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info)

    // After a release the old page files are gone from the server, so an app that was left open cannot
    // fetch its next page. Loading the app again brings the new version. Once a minute at most, so a
    // real fault never turns into a loop.
    if (!PAGE_FILE_MISSING.test(error.message)) {
      captureFrontendError(error, 'PAGE_CRASH')
      return
    }
    if (!navigator.onLine) return
    const last = Number(sessionStorage.getItem(RELOADED_AT) ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem(RELOADED_AT, String(Date.now()))
    window.location.reload()
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey)
      this.setState({ error: null })
  }

  render() {
    const { error } = this.state
    if (!error) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback

    const pageFileMissing = PAGE_FILE_MISSING.test(error.message)
    return (
      <div
        role="alert"
        className="mx-auto flex min-h-96 max-w-md flex-col items-center justify-center gap-3 p-6 text-center"
      >
        <span className="bg-tomato-light text-tomato flex size-14 items-center justify-center rounded-full">
          <AlertTriangle className="size-7" aria-hidden />
        </span>
        <h2 className="font-display text-xl font-bold">{i18n.t('errors.somethingWentWrong')}</h2>
        <p className="text-muted-foreground text-sm">
          {i18n.t(pageFileMissing ? 'errors.pageNotLoaded' : 'errors.unexpectedError')}
        </p>
        {import.meta.env.DEV && (
          <code className="text-muted-foreground text-xs">{error.message}</code>
        )}
        <Button
          className="mt-1"
          onClick={() =>
            pageFileMissing ? window.location.reload() : this.setState({ error: null })
          }
        >
          {i18n.t('errors.tryAgain')}
        </Button>
      </div>
    )
  }
}
