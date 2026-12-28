import { useCallback, useEffect, useState } from 'react'

/** Marathi and Hindi share their letters, so one voice can read the other when a phone has only one of them. */
const VOICES: Record<string, string[]> = { mr: ['mr', 'hi'], hi: ['hi', 'mr'], en: ['en-in', 'en'] }

/** Reads a step to somebody with dough on their hands. The voice is the one of the phone; nothing is sent anywhere. */
export function useReadAloud(lang: string) {
  const canRead = typeof window !== 'undefined' && 'speechSynthesis' in window
  const [isReading, setIsReading] = useState(false)

  const stop = useCallback(() => {
    if (!canRead) return
    window.speechSynthesis.cancel()
    setIsReading(false)
  }, [canRead])

  /** False when this phone has no voice for the language. */
  const read = useCallback(
    (text: string): boolean => {
      if (!canRead) return false
      const speech = window.speechSynthesis
      speech.cancel()
      const voices = speech.getVoices()
      const voice = VOICES[lang]
        ?.map((code) => voices.find((v) => v.lang.replace('_', '-').toLowerCase().startsWith(code)))
        .find(Boolean)
      // Some phones tell their voices only later; then the language alone has to do.
      if (!voice && voices.length > 0) return false
      const words = new SpeechSynthesisUtterance(text)
      if (voice) words.voice = voice
      words.lang = voice?.lang ?? `${lang}-IN`
      words.rate = 0.95
      words.onend = () => setIsReading(false)
      words.onerror = () => setIsReading(false)
      setIsReading(true)
      speech.speak(words)
      return true
    },
    [canRead, lang],
  )

  useEffect(() => stop, [stop])
  return { canRead, isReading, read, stop }
}
