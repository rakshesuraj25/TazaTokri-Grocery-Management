/** Somebody who waits for a one-time code: for a forgotten password or for a new phone number. */
export interface PasswordHelpRequest {
  id: number
  fullName: string
  phone: string
  requestedAt: string
  codeExpiresAt: string | null
  /** The wished number; empty for a forgotten password. */
  newPhone?: string | null
}

/** Shown once: the server does not keep the code. */
export interface PasswordCode {
  fullName: string
  /** Where the code must go: the number on the account, or the new number. */
  phone: string
  code: string
  validMinutes: number
}

export interface MyPhoneCheck {
  checked: boolean
  code: string | null
}
