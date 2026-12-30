/**
 * Centralized API client.
 * - Base URL from VITE_API_URL
 * - Attaches Authorization: Bearer <token>
 * - Parses errors into ApiError
 * - On 401: triggers auth logout via event
 */

export interface ApiError {
  status: number
  message: string
  /** Set by the server when the app has its own translated text for this error. */
  code?: string
  fieldErrors?: Record<string, string>
}

export class ApiRequestError extends Error {
  constructor(
    public readonly apiError: ApiError,
  ) {
    super(apiError.message)
    this.name = 'ApiRequestError'
  }
}

const BASE_URL = import.meta.env.VITE_API_URL ?? ''

/** The full address of something public on the server, for example a photo. */
export const publicAddress = (path: string) => `${BASE_URL}${path}`

function getToken(): string | null {
  return localStorage.getItem('token')
}

async function parseErrorBody(res: Response): Promise<ApiError> {
  let message = `HTTP ${res.status}`
  let code: string | undefined
  let fieldErrors: Record<string, string> | undefined

  try {
    const body = await res.json() as { message?: string; code?: string; errors?: Record<string, string> }
    message = body.message ?? message
    code = body.code
    if (body.errors) fieldErrors = body.errors
  } catch {
    // ignore JSON parse errors
  }

  return { status: res.status, message, code, fieldErrors }
}

interface RequestOptions {
  public?: boolean
  /** Give up after this time and report "no connection". */
  timeoutMs?: number
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options: RequestOptions = {},
): Promise<T> {
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }
  if (!isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  if (!options.public) {
    const token = getToken()
    if (token) headers['Authorization'] = `Bearer ${token}`
  }

  let timer: number | undefined
  let res: Response
  try {
    const answer = fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: isFormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    })
    res = options.timeoutMs
      ? await Promise.race([
          answer,
          new Promise<never>((_, giveUp) => {
            timer = window.setTimeout(() => giveUp(new Error('timeout')), options.timeoutMs)
          }),
        ])
      : await answer
  } catch {
    // Network failure / server down / CORS: status 0 lets the UI show "no connection"
    throw new ApiRequestError({ status: 0, message: 'Network error' })
  } finally {
    window.clearTimeout(timer)
  }

  if (res.status === 401) {
    // Public endpoints (e.g. login with a wrong password) must NOT end the session
    if (!options.public) window.dispatchEvent(new CustomEvent('auth:unauthorized'))
    const err = await parseErrorBody(res)
    throw new ApiRequestError(err)
  }

  if (!res.ok) {
    const err = await parseErrorBody(res)
    throw new ApiRequestError(err)
  }

  if (res.status === 204) return undefined as T

  const text = await res.text()
  return (text ? JSON.parse(text) : undefined) as T
}

/** A photo that needs the login: it is fetched, and the answer is an address on this device that an <img> can show. */
export async function privatePhoto(path: string): Promise<string> {
  const token = getToken()
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  if (!res.ok) throw new ApiRequestError(await parseErrorBody(res))
  return URL.createObjectURL(await res.blob())
}

/** Narrow an unknown error to ApiError (or a generic one). */
export function toApiError(err: unknown): ApiError {
  if (err instanceof ApiRequestError) return err.apiError
  return { status: -1, message: err instanceof Error ? err.message : String(err) }
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>('GET', path, undefined, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) =>
    request<T>('POST', path, body, opts),
  put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
}
