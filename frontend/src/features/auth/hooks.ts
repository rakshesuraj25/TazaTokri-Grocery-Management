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
  UserResponse,
} from './types'

export const authKeys = {
  me: ['auth', 'me'] as const,
  profile: ['auth', 'profile'] as const,
  photo: (picture: string, teamMemberId?: number) =>
    ['auth', 'photo', teamMemberId ?? 'me', picture] as const,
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

/** Shows a saved name or picture everywhere at once. */
function useShowProfile() {
  const syncFromMe = useAuthStore((s) => s.syncFromMe)
  const qc = useQueryClient()
  return (saved: UserResponse) => {
    const { fullName, avatar } = saved
    qc.setQueryData(authKeys.profile, saved)
    // The remembered answer of /api/me would bring the old name back on the next page.
    qc.setQueryData<MeResponse>(authKeys.me, (me) => me && { ...me, fullName, avatar })
    syncFromMe({ roles: useAuthStore.getState().user?.roles ?? [], fullName, avatar })
  }
}

export function useUpdateProfile() {
  const showProfile = useShowProfile()
  return useMutation({
    mutationFn: (body: UpdateProfileRequest) => accountApi.updateProfile(body),
    onSuccess: showProfile,
    onError: (error) => toast.error(toApiError(error).message),
  })
}

export function useSaveOwnPhoto() {
  const showProfile = useShowProfile()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (photo: Blob) => accountApi.saveOwnPhoto(photo),
    onSuccess: (saved, photo) => {
      if (saved.avatar) qc.setQueryData(authKeys.photo(saved.avatar), URL.createObjectURL(photo))
      showProfile(saved)
    },
    onError: (error) => toast.error(toApiError(error).message),
  })
}

/** Somebody's own photo, as an address that an <img> can show for as long as the page is open. */
export function useOwnPhoto(picture: string, teamMemberId?: number) {
  return useQuery({
    queryKey: authKeys.photo(picture, teamMemberId),
    queryFn: () => accountApi.ownPhoto(picture, teamMemberId),
    staleTime: Infinity,
    gcTime: Infinity,
  })
}

/**
 * Logs out. Counter bills that still wait on this phone stay here and are not lost.
 * `next` is the page to open after the next login.
 */
export function useLogout(next?: string) {
  const logout = useAuthStore((s) => s.logout)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { t } = useTranslation()

  return () => {
    logout()
    qc.clear()
    navigate(next ? `/login?next=${encodeURIComponent(next)}` : '/login', { replace: true })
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
