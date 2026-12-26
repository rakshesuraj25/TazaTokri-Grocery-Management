import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { getOfflineBills } from '@/features/sales/offlineBills'
import { toApiError } from '@/lib/api'
import { accountApi, authApi } from './api'
import { greetingFor } from './greeting'
import { normalizeRoles, postLoginPath } from './roles'
import { useAuthStore } from './store'
import type {
  ChangePasswordRequest,
  LoginRequest,
  MeResponse,
  SignupRequest,
  UpdateProfileRequest,
} from './types'

export const authKeys = {
  me: ['auth', 'me'] as const,
  profile: ['auth', 'profile'] as const,
}

/** Log in, store the session, and navigate to `next` or the role's home. */
export function useLogin(next?: string | null) {
  const setUser = useAuthStore((s) => s.setUser)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (data: LoginRequest) => authApi.login(data),
    onSuccess: (res, vars) => {
      const roles = normalizeRoles(res.roles)
      qc.clear() // never show the previous user's cached data
      setUser(
        {
          userId: res.userId,
          fullName: res.fullName,
          phone: vars.phone,
          avatar: res.avatar,
          roles,
          expiresInMinutes: res.expiresInMinutes,
        },
        res.token,
      )
      // Seed /api/me cache from login response to avoid an immediate redundant /api/me round-trip.
      qc.setQueryData<MeResponse>(authKeys.me, {
        userId: res.userId,
        fullName: res.fullName,
        phone: vars.phone,
        avatar: res.avatar,
        roles,
      })
      toast.success(greetingFor(t, res.fullName))
      navigate(postLoginPath(roles, next), { replace: true })
    },
  })
}

export function useSignup() {
  const navigate = useNavigate()
  const { t } = useTranslation()

  return useMutation({
    mutationFn: (data: SignupRequest) => authApi.signup(data),
    onSuccess: (_res, vars) => {
      toast.success(t('auth.signupSuccess'))
      navigate(`/login?phone=${encodeURIComponent(vars.phone)}`, { replace: true })
    },
  })
}

/**
 * Session restore: when a persisted session exists, validate it with /api/me
 * and refresh roles. A 401 is handled globally (logout + redirect).
 */
export function useMe() {
  const user = useAuthStore((s) => s.user)
  const syncFromMe = useAuthStore((s) => s.syncFromMe)
  const hasToken = typeof window !== 'undefined' && !!localStorage.getItem('token')

  const query = useQuery({
    queryKey: authKeys.me,
    queryFn: () => authApi.me(),
    enabled: !!user || hasToken,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  useEffect(() => {
    if (query.data) {
      const roles = normalizeRoles(query.data.roles)
      if (roles.length > 0) {
        syncFromMe({
          roles,
          phone: query.data.phone,
          userId: query.data.userId,
          fullName: query.data.fullName,
          avatar: query.data.avatar,
        })
      }
    }
  }, [query.data, syncFromMe])

  return query
}

/** The signed-in person as the server knows them, with the day they joined. */
export function useProfile() {
  return useQuery({
    queryKey: authKeys.profile,
    queryFn: () => accountApi.getProfile(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  })
}

/** Saves a new name or picture and shows it everywhere at once. */
export function useUpdateProfile() {
  const syncFromMe = useAuthStore((s) => s.syncFromMe)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => accountApi.updateProfile(body),
    onSuccess: (saved) => {
      const { fullName, avatar } = saved
      qc.setQueryData(authKeys.profile, saved)
      // The remembered answer of /api/me would bring the old name back on the next page.
      qc.setQueryData<MeResponse>(authKeys.me, (me) => me && { ...me, fullName, avatar })
      syncFromMe({ roles: useAuthStore.getState().user?.roles ?? [], fullName, avatar })
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
}

/** Logs out. Counter bills that still wait on this phone stay here and are not lost. */
export function useLogout() {
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t } = useTranslation()

  return () => {
    logout()
    qc.clear()
    navigate('/login', { replace: true })
    const waiting = getOfflineBills().length
    if (waiting > 0) toast.warning(t('staff.offline.stillHere', { count: waiting }))
    else toast.info(t('auth.loggedOut'))
  }
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (data: ChangePasswordRequest) => authApi.changePassword(data),
  })
}
