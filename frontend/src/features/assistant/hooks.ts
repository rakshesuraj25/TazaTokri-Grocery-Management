import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuthStore } from '@/features/auth/store'
import { assistantApi } from './api'

export const assistantKeys = {
  all: ['assistant'] as const,
  status: (role: string | null) => [...assistantKeys.all, 'status', role] as const,
  morning: (lang: string) => [...assistantKeys.all, 'morning', lang] as const,
  health: (month: string, lang: string) => [...assistantKeys.all, 'health', month, lang] as const,
}

/** Only asks the server when someone is signed in. */
export function useAssistantStatus() {
  const user = useAuthStore((s) => s.user)
  const role = useAuthStore((s) => s.activeRole)
  return useQuery({
    queryKey: assistantKeys.status(role),
    queryFn: () => assistantApi.status(role),
    enabled: !!user,
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useAskAssistant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Parameters<typeof assistantApi.ask>[0]) => assistantApi.ask(body),
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...assistantKeys.all, 'status'] }),
  })
}

export function useMorningMessage(lang: string) {
  return useQuery({
    queryKey: assistantKeys.morning(lang),
    queryFn: () => assistantApi.morning(lang),
    staleTime: 5 * 60_000,
    retry: false,
  })
}

export function useProductHealth(month: string, lang: string) {
  return useQuery({
    queryKey: assistantKeys.health(month, lang),
    queryFn: () => assistantApi.productHealth(month, lang),
    retry: false,
  })
}

export function useWriteProductHealth(month: string, lang: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => assistantApi.writeProductHealth(month, lang),
    onSuccess: (note) => qc.setQueryData(assistantKeys.health(month, lang), note),
  })
}

/** Opens the assistant panel from any button (the panel is mounted once per layout). */
export function openAssistant() {
  window.dispatchEvent(new Event('tazatokri:open-assistant'))
}
