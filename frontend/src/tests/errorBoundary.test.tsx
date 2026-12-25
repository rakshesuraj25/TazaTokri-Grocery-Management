import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import i18n from '@/i18n'

function Broken({ message }: { message: string }): never {
  throw new Error(message)
}

const MISSING =
  'Failed to fetch dynamically imported module: https://example.test/assets/OrdersPage-abc.js'

describe('When a page breaks', () => {
  const reload = vi.fn()
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    sessionStorage.clear()
    reload.mockClear()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.stubGlobal('location', { ...window.location, reload })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('shows a plain message, and forgets it when another page opens', () => {
    const { rerender } = render(
      <ErrorBoundary resetKey="/a">
        <Broken message="x is undefined" />
      </ErrorBoundary>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('errors.unexpectedError'))
    expect(reload).not.toHaveBeenCalled()

    rerender(<ErrorBoundary resetKey="/b">Orders</ErrorBoundary>)
    expect(screen.getByText('Orders')).toBeInTheDocument()
  })

  it('loads the app again when a page file is gone after a release, but only once a minute', () => {
    const page = (
      <ErrorBoundary>
        <Broken message={MISSING} />
      </ErrorBoundary>
    )
    render(page).unmount()
    expect(reload).toHaveBeenCalledTimes(1)
    render(page)
    expect(reload).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('errors.pageNotLoaded'))
  })

  it('can leave a small part out without a message', () => {
    const { container } = render(
      <ErrorBoundary fallback={null}>
        <Broken message="boom" />
      </ErrorBoundary>,
    )
    expect(container).toBeEmptyDOMElement()
  })
})
