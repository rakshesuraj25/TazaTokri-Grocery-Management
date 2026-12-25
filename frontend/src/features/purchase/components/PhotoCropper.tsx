import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { CropBox } from '@/lib/cropPhoto'
import { cn } from '@/lib/utils'

const MIN_SIZE = 0.08
const KEY_STEP = 0.02

const CORNERS = [
  { id: 'topLeft', x: 'left', y: 'top', cursor: 'cursor-nwse-resize' },
  { id: 'topRight', x: 'right', y: 'top', cursor: 'cursor-nesw-resize' },
  { id: 'bottomLeft', x: 'left', y: 'bottom', cursor: 'cursor-nesw-resize' },
  { id: 'bottomRight', x: 'right', y: 'bottom', cursor: 'cursor-nwse-resize' },
] as const

type Corner = (typeof CORNERS)[number]

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function moveCorner(box: CropBox, corner: Corner, x: number, y: number): CropBox {
  return {
    ...box,
    [corner.x]:
      corner.x === 'left' ? clamp(x, 0, box.right - MIN_SIZE) : clamp(x, box.left + MIN_SIZE, 1),
    [corner.y]:
      corner.y === 'top' ? clamp(y, 0, box.bottom - MIN_SIZE) : clamp(y, box.top + MIN_SIZE, 1),
  }
}

/** Shows the photo with a box on it. Drag a corner, or focus it and use the arrow keys. */
export function PhotoCropper({
  file,
  box,
  onChange,
  imageRef,
  onUnreadable,
}: {
  file: File
  box: CropBox
  onChange: (box: CropBox) => void
  imageRef: RefObject<HTMLImageElement | null>
  onUnreadable: () => void
}) {
  const { t } = useTranslation()
  const areaRef = useRef<HTMLDivElement>(null)
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])

  const drag = (corner: Corner) => (e: PointerEvent<HTMLButtonElement>) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const area = areaRef.current?.getBoundingClientRect()
    if (!area?.width || !area.height) return
    onChange(
      moveCorner(
        box,
        corner,
        (e.clientX - area.left) / area.width,
        (e.clientY - area.top) / area.height,
      ),
    )
  }

  const nudge = (corner: Corner) => (e: KeyboardEvent<HTMLButtonElement>) => {
    const dx = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0
    const dy = e.key === 'ArrowUp' ? -KEY_STEP : e.key === 'ArrowDown' ? KEY_STEP : 0
    if (!dx && !dy) return
    e.preventDefault()
    onChange(moveCorner(box, corner, box[corner.x] + dx, box[corner.y] + dy))
  }

  const pct = (v: number) => `${v * 100}%`

  return (
    <div className="bg-surface-subtle flex justify-center overflow-hidden rounded-lg p-6">
      <div ref={areaRef} className="relative inline-block select-none" data-testid="photo-cropper">
        {url && (
          <img
            ref={imageRef}
            src={url}
            alt={t('ai.photoAlt')}
            draggable={false}
            onError={onUnreadable}
            className="block max-h-[60vh] max-w-full"
          />
        )}
        <div
          aria-hidden
          className="border-primary pointer-events-none absolute border-2"
          style={{
            left: pct(box.left),
            top: pct(box.top),
            width: pct(box.right - box.left),
            height: pct(box.bottom - box.top),
          }}
        />
        {/* Darkens what will not be sent. Four strips, so nothing spills outside the photo. */}
        {[
          { left: 0, top: 0, width: '100%', height: pct(box.top) },
          { left: 0, top: pct(box.bottom), width: '100%', bottom: 0 },
          { left: 0, top: pct(box.top), width: pct(box.left), height: pct(box.bottom - box.top) },
          { right: 0, top: pct(box.top), left: pct(box.right), height: pct(box.bottom - box.top) },
        ].map((style, i) => (
          <div
            key={i}
            aria-hidden
            className="pointer-events-none absolute bg-black/65"
            style={style}
          />
        ))}
        {CORNERS.map((corner) => (
          <button
            key={corner.id}
            type="button"
            aria-label={t(`ai.corner.${corner.id}`)}
            onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
            onPointerMove={drag(corner)}
            onKeyDown={nudge(corner)}
            className={cn(
              'absolute flex size-11 -translate-x-1/2 -translate-y-1/2 touch-none items-center justify-center rounded-full',
              corner.cursor,
            )}
            style={{ left: pct(box[corner.x]), top: pct(box[corner.y]) }}
          >
            <span className="bg-primary size-5 rounded-full border-2 border-white shadow" />
          </button>
        ))}
      </div>
    </div>
  )
}
