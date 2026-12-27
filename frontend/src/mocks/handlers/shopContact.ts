import { http, HttpResponse } from 'msw'

/** The owner has not filled in the shop's details yet. */
export const shopContactHandler = http.get('*/api/public/shop-contact', () =>
  HttpResponse.json({
    legalName: null,
    address: null,
    phone: null,
    whatsapp: null,
    email: null,
    complaintsName: null,
  }),
)

export const passwordHelpHandler = http.get('*/api/owner/password-help', () =>
  HttpResponse.json([]),
)

/** Nobody waits for a new phone number. */
export const waitingNumberHandler = http.get(
  '*/api/account/phone/waiting',
  () => new HttpResponse(null, { status: 204 }),
)
