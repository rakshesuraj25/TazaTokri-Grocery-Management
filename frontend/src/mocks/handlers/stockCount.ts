import { http, HttpResponse } from 'msw'

export const stockCountHandlers = [
  http.get('*/api/staff/stock-count', () => HttpResponse.json([])),
  http.get('*/api/owner/stock-count/waiting', () => HttpResponse.json([])),
]

/** All limits switched off, as in a new shop. */
export const shopRulesHandler = http.get('*/api/owner/shop-rules', () =>
  HttpResponse.json({
    keepKg: 0,
    keepBunch: 0,
    keepPiece: 0,
    useRealWastage: false,
    firstCashLimit: 0,
  }),
)

/** Nobody has changed a setting yet. */
export const settingChangesHandler = http.get('*/api/owner/setting-changes', () =>
  HttpResponse.json([]),
)
