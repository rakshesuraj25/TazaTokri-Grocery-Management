const rooms = new Map<HTMLElement, number>()

const tell = () =>
  document.documentElement.style.setProperty(
    '--dock',
    `${Math.round(Math.max(0, ...rooms.values()))}px`,
  )

/**
 * The `ref` of a bar that stays at the bottom of the screen. `--dock` is the room that such bars take: the tomato button
 * stands on them, and never in front of them. A bar that is hidden on this screen takes no room.
 */
export function dockBottom(bar: HTMLElement | null) {
  if (!bar || typeof ResizeObserver === 'undefined') return
  const measure = () => {
    const above = parseFloat(getComputedStyle(bar).bottom) || 0
    rooms.set(bar, bar.offsetHeight === 0 ? 0 : bar.offsetHeight + above)
    tell()
  }
  const watcher = new ResizeObserver(measure)
  watcher.observe(bar)
  window.addEventListener('resize', measure)
  measure()
  return () => {
    watcher.disconnect()
    window.removeEventListener('resize', measure)
    rooms.delete(bar)
    tell()
  }
}
