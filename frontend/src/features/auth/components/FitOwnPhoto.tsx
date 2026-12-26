import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ZoomIn, ZoomOut } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { cutProfilePhoto } from '@/lib/cropPhoto'
import { useSaveOwnPhoto } from '../hooks'
import { boxOf, FIRST_VIEW, MAX_ZOOM, moved } from '../photoView'

const KEY_STEP = 0.05

interface Point {
  x: number
  y: number
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y) || 1

/** Your photo behind a round window: move it, bring it closer, and only what is in the window is saved. */
export function FitOwnPhoto({
  photo,
  onUnreadable,
  onBack,
  onSaved,
}: {
  photo: File
  onUnreadable: () => void
  onBack: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const save = useSaveOwnPhoto()
  const imageRef = useRef<HTMLImageElement>(null)
  const fingers = useRef(new Map<number, Point>())
  const [src, setSrc] = useState<string>()
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [view, setView] = useState(FIRST_VIEW)

  useEffect(() => {
    const address = URL.createObjectURL(photo)
    setSrc(address)
    return () => URL.revokeObjectURL(address)
  }, [photo])

  const ready = size.width > 0 && size.height > 0

  const press = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
  }
  // One finger moves the photo. Two fingers also bring it closer: each of them does half of the moving.
  const drag = (e: PointerEvent<HTMLDivElement>) => {
    const before = fingers.current.get(e.pointerId)
    if (!before || !ready) return
    const now = { x: e.clientX, y: e.clientY }
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1]
    fingers.current.set(e.pointerId, now)
    const share = e.currentTarget.clientWidth * (other ? 2 : 1)
    const by = {
      dx: (now.x - before.x) / share,
      dy: (now.y - before.y) / share,
      closer: other ? distance(now, other) / distance(before, other) : 1,
    }
    setView((v) => moved(v, size, by))
  }
  const release = (e: PointerEvent<HTMLDivElement>) => void fingers.current.delete(e.pointerId)

  const nudge = (e: KeyboardEvent<HTMLDivElement>) => {
    const dx = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0
    const dy = e.key === 'ArrowUp' ? -KEY_STEP : e.key === 'ArrowDown' ? KEY_STEP : 0
    if ((!dx && !dy) || !ready) return
    e.preventDefault()
    setView((v) => moved(v, size, { dx, dy }))
  }

  const use = async () => {
    if (!imageRef.current) return
    try {
      save.mutate(await cutProfilePhoto(imageRef.current, boxOf(view, size)), {
        onSuccess: onSaved,
      })
    } catch {
      toast.error(t('account.photo.unreadable'))
    }
  }

  const box = ready ? boxOf(view, size) : null
  const pct = (v: number) => `${v * 100}%`

  return (
    <div className="space-y-4">
      <div
        role="group"
        tabIndex={0}
        aria-label={t('account.photo.window')}
        data-testid="photo-window"
        onPointerDown={press}
        onPointerMove={drag}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={nudge}
        className="focus-visible:ring-ring/50 relative mx-auto aspect-square w-full max-w-[min(18rem,50dvh)] cursor-grab touch-none overflow-hidden rounded-xl bg-black outline-none select-none focus-visible:ring-4 active:cursor-grabbing"
      >
        {src && (
          <img
            ref={imageRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={({ currentTarget: { naturalWidth: width, naturalHeight: height } }) => {
              setSize({ width, height })
              setView(moved(FIRST_VIEW, { width, height }))
            }}
            onError={onUnreadable}
            className="absolute max-w-none"
            style={
              box
                ? {
                    width: pct(1 / (box.right - box.left)),
                    height: pct(1 / (box.bottom - box.top)),
                    left: pct(-box.left / (box.right - box.left)),
                    top: pct(-box.top / (box.bottom - box.top)),
                  }
                : { visibility: 'hidden' }
            }
          />
        )}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_10rem_rgb(0_0_0/0.55)] ring-2 ring-white/90"
        />
      </div>

      <label className="mx-auto flex max-w-72 items-center gap-3">
        <span className="sr-only">{t('account.photo.zoom')}</span>
        <ZoomOut className="text-muted-foreground size-5 shrink-0" aria-hidden />
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={view.zoom}
          disabled={!ready}
          onChange={(e) => {
            const zoom = Number(e.target.value)
            setView((v) => moved(v, size, { closer: zoom / v.zoom }))
          }}
          className="accent-primary h-11 min-w-0 flex-1 cursor-pointer"
        />
        <ZoomIn className="text-muted-foreground size-5 shrink-0" aria-hidden />
      </label>

      <div className="flex flex-wrap gap-2">
        <Button variant="outline" className="flex-1" onClick={onBack} disabled={save.isPending}>
          {t('account.photo.other')}
        </Button>
        <Button
          className="flex-1"
          onClick={() => void use()}
          disabled={!ready}
          loading={save.isPending}
        >
          {t('account.photo.use')}
        </Button>
      </div>
    </div>
  )
}
