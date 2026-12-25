import { api } from '@/lib/api'

export interface CheckQuestion {
  id: string
  lang: string
  question: string
}

export type CheckProblem =
  'NO_ANSWER' | 'WRONG_SOURCE' | 'SHOULD_NOT_KNOW' | 'WRONG_LANGUAGE' | 'SHOWS_NUMBER'

export interface CheckResult {
  id: string
  ok: boolean
  problem: CheckProblem | null
  answer: string
}

export const questionCheckApi = {
  questions: () => api.get<CheckQuestion[]>('/api/assistant/question-check'),
  run: (id: string) => api.post<CheckResult>(`/api/assistant/question-check/${id}`, {}),
}
