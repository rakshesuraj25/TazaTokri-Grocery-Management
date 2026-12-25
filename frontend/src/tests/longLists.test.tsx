import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// These tests need a browser that can tell when the end of a list comes into view.
const seen = vi.hoisted(() => {
  const watching = new Set<(entries: { isIntersecting: boolean }[]) => void>()
  class Watcher {
    constructor(private readonly tell: (entries: { isIntersecting: boolean }[]) => void) {}
    observe() {
      watching.add(this.tell)
    }
    unobserve() {}
    disconnect() {
      watching.delete(this.tell)
    }
  }
  Object.assign(globalThis, { IntersectionObserver: Watcher })
  return {
    watching,
    reachEnd: () => [...watching].forEach((tell) => tell([{ isIntersecting: true }])),
  }
})

import { LoadMore } from '@/components/LoadMore'
import { ShortList } from '@/components/ShortList'
import { useShowMore } from '@/hooks/useShowMore'
import { nextPageOf } from '@/lib/paging'

const NUMBERS = Array.from({ length: 60 }, (_, i) => i + 1)

const screenIs = (phone: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: phone,
    addEventListener() {},
    removeEventListener() {},
  }))

function LongList({ filter = 'a' }: { filter?: string }) {
  const list = useShowMore(NUMBERS, 24, filter)
  return (
    <>
      <ul>
        {list.visible.map((n) => (
          <li key={n}>{n}</li>
        ))}
      </ul>
      <LoadMore
        shown={list.shown}
        total={list.total}
        hasMore={list.hasMore}
        onMore={list.showMore}
      />
    </>
  )
}

const lines = () => screen.getAllByRole('listitem').length

describe('Long lists', () => {
  afterAll(() => void Reflect.deleteProperty(globalThis, 'IntersectionObserver'))
  beforeEach(() => screenIs(false))
  afterEach(() => vi.unstubAllGlobals())

  it('adds the next part each time the end comes into view, until everything is there', () => {
    render(<LongList />)
    expect(lines()).toBe(24)
    act(seen.reachEnd)
    expect(lines()).toBe(48)
    act(seen.reachEnd)
    expect(lines()).toBe(60)
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
    expect(seen.watching.size).toBe(0)
  })

  it('also loads with the button, and starts again when the filter changes', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<LongList />)
    await user.click(screen.getByRole('button', { name: 'Load more' }))
    expect(lines()).toBe(48)
    rerender(<LongList filter="b" />)
    expect(lines()).toBe(24)
  })

  it('takes smaller steps on a phone, and prints the complete list', () => {
    screenIs(true)
    render(<LongList />)
    expect(lines()).toBe(12)
    act(() => void window.dispatchEvent(new Event('beforeprint')))
    expect(lines()).toBe(60)
  })

  it('does not keep trying by itself while loading or after a failure', () => {
    const onMore = vi.fn()
    const { rerender } = render(<LoadMore shown={20} hasMore loading onMore={onMore} />)
    act(seen.reachEnd)
    rerender(<LoadMore shown={20} hasMore failed onMore={onMore} />)
    act(seen.reachEnd)
    expect(onMore).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Load more' })).toBeEnabled()
  })

  it('asks the server for a next part only after a full one', () => {
    const next = nextPageOf(2)
    expect(next(['a', 'b'], [['a', 'b']])).toBe(1)
    expect(next(['c'], [['a', 'b'], ['c']])).toBeUndefined()
    expect(renderHook(() => useShowMore(NUMBERS.slice(0, 5))).result.current.hasMore).toBe(false)
  })

  it('folds a list inside a card and opens it on request', async () => {
    const user = userEvent.setup()
    render(<ShortList items={NUMBERS.slice(0, 9)}>{(n) => <li key={n}>{n}</li>}</ShortList>)
    expect(lines()).toBe(6)
    await user.click(screen.getByRole('button', { name: 'Show all 9' }))
    expect(lines()).toBe(9)
  })
})
