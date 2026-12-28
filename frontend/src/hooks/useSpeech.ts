import { useCallback, useEffect, useRef, useState } from 'react'

/** The parts of the browser's own speech service that we use. TypeScript does not know it yet. */
interface Recognition {
  lang: string
  interimResults: boolean
  onresult:
    | ((event: {
        results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>
      }) => void)
    | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}
type RecognitionClass = new () => Recognition

function speechService(): RecognitionClass | undefined {
  if (typeof window === 'undefined') return undefined
  const from = window as unknown as Record<string, RecognitionClass | undefined>
  return from.SpeechRecognition ?? from.webkitSpeechRecognition
}

export type SpeechLanguage = 'mr' | 'hi' | 'en'
export const SPEECH_LANGUAGES: SpeechLanguage[] = ['mr', 'hi', 'en']
const TAG: Record<SpeechLanguage, string> = { mr: 'mr-IN', hi: 'hi-IN', en: 'en-IN' }

/** `blocked`: the microphone may not be used. `failed`: the speech service gave no answer, often without internet. */
export type SpeechProblem = 'blocked' | 'failed'

/**
 * Turns speech into text with the browser's own speech service. It listens only after a press, goes on as long as
 * somebody speaks, and stops by itself when it stays quiet.
 */
export function useSpeech(onText: (text: string) => void) {
  const [isListening, setIsListening] = useState(false)
  /** The words of the sentence that is being spoken. */
  const [hearing, setHearing] = useState('')
  const [problem, setProblem] = useState<SpeechProblem | null>(null)
  const running = useRef<Recognition | null>(null)
  const tell = useRef(onText)
  useEffect(() => {
    tell.current = onText
  }, [onText])

  const stop = useCallback(() => running.current?.stop(), [])

  const start = useCallback((language: SpeechLanguage) => {
    const Service = speechService()
    if (!Service || running.current) return
    const service = new Service()
    running.current = service
    service.lang = TAG[language]
    service.interimResults = true
    let heard = ''
    let isStopped = false

    service.onresult = ({ results }) => {
      let final = ''
      let open = ''
      for (const result of Array.from(results)) {
        if (result.isFinal) final += result[0].transcript
        else open += result[0].transcript
      }
      heard = final.trim()
      setHearing((final + open).trim())
    }
    service.onerror = ({ error }) => {
      isStopped = true
      if (error === 'not-allowed' || error === 'service-not-allowed') setProblem('blocked')
      else if (error !== 'no-speech' && error !== 'aborted') setProblem('failed')
    }
    const finish = () => {
      running.current = null
      setIsListening(false)
      setHearing('')
    }
    // Phones end after every sentence. As long as something was said, it listens for the next one.
    service.onend = () => {
      const text = heard
      heard = ''
      setHearing('')
      if (text) tell.current(text)
      if (!text || isStopped || running.current !== service) return finish()
      try {
        service.start()
      } catch {
        finish()
      }
    }
    // A press on "stop" still takes what was said last.
    service.stop = ((stopService) => () => {
      isStopped = true
      stopService.call(service)
    })(service.stop)

    setProblem(null)
    setIsListening(true)
    try {
      service.start()
    } catch {
      setProblem('failed')
      finish()
    }
  }, [])

  // Leaving the page ends it at once: nobody is listened to who does not see it.
  useEffect(
    () => () => {
      const service = running.current
      running.current = null
      service?.abort()
    },
    [],
  )

  return { isSupported: speechService() !== undefined, isListening, hearing, problem, start, stop }
}

const LANGUAGE_KEY = 'tazatokri.speech.language'

/** The language somebody speaks, which is often not the one they read. This phone remembers it. */
export function useSpeechLanguage(
  appLanguage: string,
): [SpeechLanguage, (next: SpeechLanguage) => void] {
  const [chosen, setChosen] = useState<SpeechLanguage | null>(() => {
    try {
      const saved = localStorage.getItem(LANGUAGE_KEY) as SpeechLanguage | null
      return saved && SPEECH_LANGUAGES.includes(saved) ? saved : null
    } catch {
      return null
    }
  })
  const usual = SPEECH_LANGUAGES.find((language) => appLanguage.startsWith(language)) ?? 'mr'
  return [
    chosen ?? usual,
    (next) => {
      setChosen(next)
      try {
        localStorage.setItem(LANGUAGE_KEY, next)
      } catch {
        // Private window: the choice lasts until the page is closed.
      }
    },
  ]
}
