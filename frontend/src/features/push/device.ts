import { api } from '@/lib/api'

/** Whose phone this is, so the next person who signs in here does not get the last one's alerts. */
const OWNER_KEY = 'tazatokri-alerts-for'

export type AlertState = 'checking' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on'

const isIphone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

const supported = () =>
  'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

function toBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const raw = atob(base64url.replace(/-/g, '+').replace(/_/g, '/'))
  const bytes = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i)
  return bytes
}

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration()
  return { registration, subscription: await registration?.pushManager.getSubscription() }
}

function register(subscription: PushSubscription, language: string, forShop: boolean) {
  const { keys } = subscription.toJSON()
  return api.post<void>('/api/push/subscribe', {
    endpoint: subscription.endpoint,
    p256dh: keys?.p256dh,
    auth: keys?.auth,
    language: ['mr', 'hi'].includes(language) ? language : 'en',
    forShop,
  })
}

const who = (userId: number, forShop: boolean) => `${userId}:${forShop ? 'shop' : 'me'}`

export const device = {
  /** What this phone can do now. When alerts are on, the server is told again, so its list stays right. */
  async check(userId: number, language: string, forShop: boolean): Promise<AlertState> {
    // On an iPhone alerts exist only for the app on the home screen.
    if (!supported()) return isIphone() ? 'install' : 'unsupported'
    if (Notification.permission === 'denied') return 'blocked'
    const { registration, subscription } = await currentSubscription()
    if (!registration) return 'unsupported'
    if (!subscription || localStorage.getItem(OWNER_KEY) !== who(userId, forShop)) return 'off'
    await register(subscription, language, forShop).catch(() => undefined)
    return 'on'
  },

  async switchOn(userId: number, language: string, forShop: boolean): Promise<AlertState> {
    if ((await Notification.requestPermission()) !== 'granted') {
      return Notification.permission === 'denied' ? 'blocked' : 'off'
    }
    const { publicKey } = await api.get<{ publicKey: string }>('/api/push/key')
    const { registration, subscription } = await currentSubscription()
    if (!registration) return 'unsupported'
    const applicationServerKey = toBytes(publicKey)
    let active = subscription
    const old = active?.options.applicationServerKey
    if (active && old && !sameBytes(new Uint8Array(old), applicationServerKey)) {
      await active.unsubscribe()
      active = null
    }
    active ??= await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    })
    await register(active, language, forShop)
    localStorage.setItem(OWNER_KEY, who(userId, forShop))
    // One alert straight away, so everybody sees that it works.
    await api.post<void>('/api/push/test', { endpoint: active.endpoint }).catch(() => undefined)
    return 'on'
  },

  async switchOff(): Promise<AlertState> {
    localStorage.removeItem(OWNER_KEY)
    const { subscription } = await currentSubscription()
    if (subscription) {
      await api
        .post<void>('/api/push/unsubscribe', { endpoint: subscription.endpoint })
        .catch(() => undefined)
      await subscription.unsubscribe()
    }
    return 'off'
  },
}

function sameBytes(a: Uint8Array, b: Uint8Array) {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** At sign-out the browser forgets the alerts; the server's copy is removed when its next alert finds nobody. */
export function forgetAlerts() {
  if (!localStorage.getItem(OWNER_KEY)) return
  localStorage.removeItem(OWNER_KEY)
  if (!supported()) return
  void currentSubscription()
    .then(({ subscription }) => subscription?.unsubscribe())
    .catch(() => undefined)
}
