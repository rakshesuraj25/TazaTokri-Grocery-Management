export interface PasswordHelpRequest {
  id: number
  fullName: string
  phone: string
  requestedAt: string
  codeExpiresAt: string | null
}

/** Shown once: the server does not keep the code. */
export interface PasswordCode {
  fullName: string
  phone: string
  code: string
  validMinutes: number
}

export interface MyPhoneCheck {
  checked: boolean
  code: string | null
}
