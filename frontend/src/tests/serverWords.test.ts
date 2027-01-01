import { afterEach, describe, expect, it } from 'vitest'
import { http, HttpResponse } from 'msw'
import i18n from '@/i18n'
import en from '@/i18n/locales/en.json'
import hi from '@/i18n/locales/hi.json'
import mr from '@/i18n/locales/mr.json'
import { api, toApiError } from '@/lib/api'
import { SERVER_WORD_KEYS, serverWords } from '@/lib/serverWords'
import { server } from '@/mocks/server'

const text = (file: unknown, key: string) =>
  key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], file)
const gaps = (s: unknown) => (String(s).match(/\{\{\w+\}\}/g) ?? []).sort()

const errorOf = (path: string) => api.get(path, { public: true }).then(() => null, toApiError)

afterEach(() => i18n.changeLanguage('en'))

describe('what the server says, in the language of the reader', () => {
  it('has a text in all three languages for every sentence, with the same gaps to fill', () => {
    for (const key of SERVER_WORD_KEYS) {
      expect(text(en, key), key).toBeTypeOf('string')
      for (const file of [mr, hi]) {
        expect(text(file, key), key).toBeTypeOf('string')
        expect(gaps(text(file, key)), key).toEqual(gaps(text(en, key)))
      }
    }
  })

  it('leaves no gap open', () => {
    const t = (key: string, values: Record<string, string>) => i18n.t(key, values)
    const said = [
      'Only 1.5 KG of Tomato in stock',
      'Tomato is not available today',
      'Tomato in Sambar Pack is not available today',
      'Invalid selling option for Okra',
      'Minimum order is Rs 150.00',
      'Until your first delivery, cash orders can be up to ₹500. Please pay online or order less.',
      'Minimum order of Rs 300.00 required for this promo code',
      'Minimum 50 points required to redeem',
      'Maximum 200 points can be redeemed per order',
      'Amount due is Rs 240.00',
      'Collect Rs 240.00 and send the payment method and amount',
      'Cash pending is Rs 900.00, not Rs 800.00',
      'Incorrect delivery OTP. 3 attempt(s) remaining.',
      'Okra: packed weight is too far above the ordered 2',
      'Okra was replaced by another vegetable. Pack 0 or take the replacement out',
      'No price set for Okra',
      'Okra has no price',
      'Bill #12 is already cancelled',
    ]
    for (const sentence of said) {
      const words = serverWords(sentence, t)
      expect(words, sentence).toBeTruthy()
      expect(words, sentence).not.toContain('{{')
    }
    expect(serverWords('Minimum order is Rs 150.00', t)).toBe('The smallest order is ₹150.')
    expect(serverWords('Something nobody wrote a text for', t)).toBeNull()
  })

  it('reaches every screen, because the error itself carries the words', async () => {
    await i18n.changeLanguage('mr')
    server.use(
      http.get('*/api/test/stock', () =>
        HttpResponse.json({ message: 'Only 2 KG of Tomato in stock' }, { status: 409 }),
      ),
      http.get('*/api/test/asleep', () => new HttpResponse('<html>', { status: 503 })),
      http.get('*/api/test/offline', () => HttpResponse.error()),
    )
    const stock = await errorOf('/api/test/stock')
    expect(stock?.message).toBe('Tomato फक्त 2 KG शिल्लक आहे.')
    expect(stock?.said).toBe('Only 2 KG of Tomato in stock')
    expect((await errorOf('/api/test/asleep'))?.message).toBe(mr.server.waking)
    expect((await errorOf('/api/test/offline'))?.message).toBe(mr.errors.network)
  })
})
