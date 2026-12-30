import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { create } from 'zustand'
import { useAuthStore } from '@/features/auth/store'
import { todayIST } from '@/lib/dates'
import { assistantApi } from './api'

const assistantKeys = {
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

/** Where people bill, count or type, nobody talks to them, and the tomato makes itself small. */
const QUIET_PAGES = [
  '/staff/orders',
  '/staff/sale',
  '/staff/quick-entry',
  '/staff/purchases/new',
  '/staff/stock-count',
  '/staff/cash-closing',
  '/staff/price-suggestions',
  '/staff/catalog/',
]
export const isQuietPage = (pathname: string) =>
  QUIET_PAGES.some((page) => pathname.startsWith(page))

/** A vegetable stands in the corner and speaks. The tomato button lives there too and waits for its turn. */
export const useTalking = create(() => ({ isTalking: false }))

/** Opens the assistant panel from any button (the panel is mounted once per layout), and may ask something at once. */
export function openAssistant(question?: string) {
  rememberAssistantUse()
  window.dispatchEvent(new CustomEvent(OPEN_ASSISTANT, { detail: question }))
}
export const OPEN_ASSISTANT = 'tazatokri:open-assistant'

/** What was asked together with opening the panel. */
export const askedWith = (event: Event) =>
  event instanceof CustomEvent && typeof event.detail === 'string' ? event.detail : undefined

const USED_ON = 'tazatokri.assistant.used'

/** The button draws attention to itself until the assistant was opened once today. */
export function wasAssistantUsedToday(): boolean {
  try {
    return localStorage.getItem(USED_ON) === todayIST()
  } catch {
    return true
  }
}

function rememberAssistantUse() {
  try {
    localStorage.setItem(USED_ON, todayIST())
  } catch {
    // Private window: the button only shines a little longer.
  }
}
