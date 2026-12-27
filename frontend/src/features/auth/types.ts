export type Role = 'OWNER' | 'STAFF' | 'DELIVERY' | 'CUSTOMER'

export interface AuthUser {
  userId?: number
  fullName?: string
  phone?: string
  /** The vegetable chosen as profile picture; null = none, so the first letter of the name is shown. */
  avatar?: string | null
  roles: Role[]
  expiresInMinutes?: number
  /** epoch ms when the token expires (computed at login) */
  expiresAt?: number
}

export interface LoginRequest {
  phone: string
  password: string
}

export interface SignupRequest {
  fullName: string
  phone: string
  password: string
}

export interface RegisterRequest {
  fullName: string
  phone: string
  email?: string
  password: string
  roles: Role[]
}

export interface LoginResponse {
  token: string
  tokenType: string
  expiresInMinutes: number
  userId: number
  fullName: string
  /** Should be Role[]; parse defensively with normalizeRoles() */
  roles: Role[] | string
  avatar?: string | null
}

export interface UserResponse {
  id: number
  fullName: string
  phone: string
  email: string | null
  roles: Role[] | string
  avatar?: string | null
  /** yyyy-mm-dd */
  memberSince?: string | null
}

/** What is left out stays as it is; an empty avatar takes the picture away. */
export interface UpdateProfileRequest {
  fullName?: string
  avatar?: string
}

export interface MeResponse {
  phone?: string
  roles: Role[] | string
  userId?: number
  fullName?: string
  avatar?: string | null
}

export interface ChangePasswordRequest {
  currentPassword: string
  newPassword: string
}

export interface ChangePasswordResponse {
  message: string
}

export interface ForgotPasswordRequest {
  phone: string
}

export interface ForgotPasswordResponse {
  message: string
  /** Empty when the shop sends the code by hand. */
  resetToken: string | null
  expiresInMinutes: number
  devOtp?: string | null
  shopSendsCode?: boolean
}

export interface ResetPasswordRequest {
  phone: string
  otp: string
  resetToken: string
  newPassword: string
}

export interface VerificationChallengeResponse {
  message: string
  /** Empty when the shop sends the code by hand. */
  challengeToken: string | null
  maskedTarget: string
  expiresInMinutes: number
  devOtp?: string | null
  shopSendsCode?: boolean
}

/** A new number that waits for the code from the shop. */
export interface WaitingNumber {
  newPhone: string
  requestedAt: string
  codeMade: boolean
}

export interface PhoneUpdateResponse {
  message: string
  user: UserResponse
  token: string
  expiresInMinutes: number
}
