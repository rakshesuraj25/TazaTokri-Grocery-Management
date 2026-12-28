import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** A pot on the stove: it rings when this step is done. */
export interface CookTimer {
  dish: string
  step: number
  minutes: number
  endsAt: number
}

const isSame = (a: Pick<CookTimer, 'dish' | 'step'>, b: Pick<CookTimer, 'dish' | 'step'>) =>
  a.dish === b.dish && a.step === b.step

/** Kept on this phone: it goes on while the customer looks at the shop, and after the page was opened again. */
export const useCookTimers = create<{
  timers: CookTimer[]
  start: (dish: string, step: number, minutes: number) => void
  stop: (dish: string, step: number) => void
}>()(
  persist(
    (set) => ({
      timers: [],
      start: (dish, step, minutes) => {
        prepareBell()
        const timer = { dish, step, minutes, endsAt: Date.now() + minutes * 60_000 }
        set(({ timers }) => ({
          timers: [...timers.filter((t) => !isSame(t, timer)), timer].sort(
            (a, b) => a.endsAt - b.endsAt,
          ),
        }))
      },
      stop: (dish, step) =>
        set(({ timers }) => ({ timers: timers.filter((t) => !isSame(t, { dish, step })) })),
    }),
    { name: 'tazatokri-cook-timers' },
  ),
)

/** The time now, again every second while something is counting. */
export function useNow(isCounting: boolean): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!isCounting) return
    // At once, because the last look at the clock may be long ago.
    const first = setTimeout(() => setNow(Date.now()))
    const every = setInterval(() => setNow(Date.now()), 1000)
    return () => {
      clearTimeout(first)
      clearInterval(every)
    }
  }, [isCounting])
  return now
}

/** "4:05". The clock on the page may be a second old when the timer starts: it never shows more than the whole time. */
export function timeLeft({ endsAt, minutes }: CookTimer, now: number): string {
  const seconds = Math.min(minutes * 60, Math.max(0, Math.ceil((endsAt - now) / 1000)))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

let sound: AudioContext | undefined

/** Phones allow a sound only after a tap, so the bell is made ready when the timer starts. */
function prepareBell() {
  try {
    sound ??= new AudioContext()
    void sound.resume()
  } catch {
    // No sound on this device: the message on the screen has to do.
  }
}

/** Three double rings, and the phone shakes. */
export function ring() {
  navigator.vibrate?.([300, 150, 300, 500, 300, 150, 300])
  if (!sound) return
  for (let i = 0; i < 6; i += 1) {
    const at = sound.currentTime + i * 0.28 + Math.floor(i / 2) * 0.45
    const tone = sound.createOscillator()
    const volume = sound.createGain()
    tone.frequency.value = i % 2 === 0 ? 880 : 1175
    volume.gain.setValueAtTime(0.0001, at)
    volume.gain.exponentialRampToValueAtTime(0.35, at + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.26)
    tone.connect(volume).connect(sound.destination)
    tone.start(at)
    tone.stop(at + 0.28)
  }
}
