import { api } from '@/lib/api'
import type { Role } from '@/features/auth/types'
import type {
  AssistantAnswer,
  AssistantStatus,
  AssistantTurn,
  MorningMessage,
  ProductHealthNote,
} from './types'

export const assistantApi = {
  status: (role: Role | null) =>
    api.get<AssistantStatus>(`/api/assistant/status${role ? `?role=${role}` : ''}`),
  ask: (body: { question: string; lang: string; role: Role | null; history: AssistantTurn[] }) =>
    api.post<AssistantAnswer>('/api/assistant/ask', body),
  morning: (lang: string) => api.get<MorningMessage>(`/api/assistant/morning?lang=${lang}`),
  productHealth: (month: string, lang: string) =>
    api.get<ProductHealthNote>(`/api/assistant/product-health?month=${month}&lang=${lang}`),
  writeProductHealth: (month: string, lang: string) =>
    api.post<ProductHealthNote>('/api/assistant/product-health', { month, lang }),
}
