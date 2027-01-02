import { expect, test, type Page, type Route } from '@playwright/test'

/** A day in the shop, in a real browser. The server is played by these answers; all names are made up. */

const json = (route: Route, body: unknown, status = 200) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })

const TOMATO = {
  id: 1,
  nameEn: 'Tomato',
  nameMr: 'टोमॅटो',
  nameHi: 'टमाटर',
  imageUrl: null,
  category: 'Everyday Vegetables',
  baseUnit: 'KG',
  pricePerUnit: '40.00',
  stock: '25.000',
  availableStock: '25.000',
  inStock: true,
  available: true,
  options: [
    { unitId: 10, label: '1 kg', quantityInBaseUnit: '1.000', price: '40.00', defaultOption: true },
  ],
}

const SETTINGS = {
  storeOpen: true,
  cutoffTime: '18:00',
  minOrder: 0,
  deliveryFee: 30,
  freeDeliveryAbove: 300,
  pincodes: ['411026'],
}

async function signIn(
  page: Page,
  role: 'OWNER' | 'STAFF' | 'CUSTOMER',
  answers: Record<string, unknown> = {},
) {
  // Anything a test does not care about gets an empty answer instead of a real server.
  await page.route(/\/api\//, (route) => json(route, []))
  await page.route('**/api/assistant/status*', (route) =>
    json(route, { enabled: false, role, remainingToday: 0 }),
  )
  await page.route('**/api/auth/login', (route) =>
    json(route, {
      token: 'test-token',
      tokenType: 'Bearer',
      expiresInMinutes: 60,
      userId: 2,
      fullName: 'Sample Person',
      roles: [role],
    }),
  )
  await page.route('**/api/me', (route) => json(route, { phone: '9000000001', roles: [role] }))
  await page.route('**/api/staff/catalog', (route) => json(route, [TOMATO]))
  for (const [path, body] of Object.entries(answers)) {
    await page.route(`**${path}`, (route) => json(route, body))
  }
  await page.goto('/login')
  await page.getByRole('textbox', { name: /phone/i }).fill('9000000001')
  await page.getByLabel(/^password$/i).fill('sample-password')
  await page.getByRole('button', { name: /log in/i }).click()
  await expect(page).toHaveURL(role === 'CUSTOMER' ? /\/shop/ : /\/staff\//)
}

const saved = (id: number) => ({
  id,
  createdAt: new Date().toISOString(),
  paymentMethod: 'CASH',
  totalAmount: '40.00',
  soldBy: 2,
  items: [
    {
      vegetableId: 1,
      vegetableName: 'Tomato',
      baseUnit: 'KG',
      quantity: '1.000',
      unitPrice: '40.00',
      lineTotal: '40.00',
    },
  ],
})

test('staff bill one kilo of tomatoes for cash, and it is sent exactly once', async ({ page }) => {
  const bills: { clientRef: string; paymentMethod: string; items: unknown[] }[] = []
  await signIn(page, 'STAFF')
  await page.route(/\/api\/sales(\?.*)?$/, (route) => {
    if (route.request().method() !== 'POST') return json(route, [])
    bills.push(route.request().postDataJSON())
    return json(route, saved(501), 201)
  })
  await page.goto('/staff/sale')
  await page.getByTestId('quick-sale-card-1').getByRole('button', { name: /1 kg/i }).click()
  await page.getByTestId('quick-sale-submit').dblclick()

  await expect(page.getByText(/501/).first()).toBeVisible()
  expect(bills).toHaveLength(1)
  expect(bills[0]!.clientRef).not.toBe('')
  expect(bills[0]!.paymentMethod).toBe('CASH')
  expect(bills[0]!.items).toHaveLength(1)
})

test('a bill made without internet is sent once when the internet is back', async ({
  page,
  context,
}) => {
  const sent: { clientRef: string }[] = []
  await signIn(page, 'STAFF')
  await page.route('**/api/sales/offline', (route) => {
    sent.push(route.request().postDataJSON())
    return json(route, saved(502), 201)
  })
  await page.goto('/staff/sale')
  await page.getByTestId('quick-sale-card-1').getByRole('button', { name: /1 kg/i }).click()

  await context.setOffline(true)
  await page.getByTestId('quick-sale-submit').click()
  await expect(page.getByRole('dialog', { name: 'Bill saved on this phone' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'See bills' })).toBeVisible()
  expect(sent).toHaveLength(0)

  await context.setOffline(false)
  await expect.poll(() => sent.length).toBe(1)
  await expect(page.getByRole('button', { name: 'See bills' })).toBeHidden()
  expect(sent).toHaveLength(1)
})

test('the owner turns the buy list into a filled purchase form', async ({ page }) => {
  await signIn(page, 'OWNER', {
    '/api/inventory/buy-list*': {
      forDate: '2027-01-18',
      coverDays: 1,
      itemCount: 1,
      estimatedTotal: '120.00',
      noHistoryCount: 0,
      groups: [
        {
          supplierId: 7,
          supplierName: 'Sample Market',
          estimatedTotal: '120.00',
          lines: [
            {
              vegetableId: 1,
              nameEn: 'Tomato',
              nameMr: null,
              nameHi: null,
              unit: 'KG',
              currentStock: '2.000',
              avgDailyDemand: '8.0',
              suggestedQty: '6.0',
              rate: '20.00',
              rateDate: '2027-01-17',
              estimatedCost: '120.00',
              urgent: true,
            },
          ],
        },
      ],
    },
    '/api/suppliers*': [{ id: 7, name: 'Sample Market', type: 'WHOLESALE_MARKET', active: true }],
    '/api/vegetables*': [{ id: 1, nameEn: 'Tomato', baseUnit: 'KG', active: true }],
  })
  await page.goto('/staff/buy-list')
  await page.getByTestId('buy-start-7').click()

  await expect(page).toHaveURL(/\/staff\/purchases\/new/)
  await expect(page.getByLabel(/quantity/i).first()).toHaveValue('6')
  await expect(page.getByLabel(/rate/i).first()).toHaveValue('20.00')
})

test('staff cannot open the pages with the shop’s profit', async ({ page }) => {
  await signIn(page, 'STAFF')
  for (const path of ['/staff/vegetable-profit', '/staff/price-effect', '/staff/settings']) {
    await page.goto(path)
    await expect(page).toHaveURL(/\/403/)
  }
})

test('a customer says in the cart what to do when a vegetable runs out, and finds an old order', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const placed: { ifUnavailable: string }[] = []
  const past = (id: number, vegetableName: string) => ({
    id,
    status: 'DELIVERED',
    paymentMethod: 'COD',
    deliveryDate: '2026-12-01',
    estimatedTotal: '80.00',
    finalTotal: '80.00',
    createdAt: '2026-12-01T09:00:00',
    items: [{ vegetableId: id, vegetableName, quantity: '1.000' }],
  })
  await signIn(page, 'CUSTOMER', {
    '/api/public/vegetables': [TOMATO],
    '/api/public/store-settings': SETTINGS,
    '/api/customer/addresses': [
      { id: 1, label: 'Home', line1: 'Test Lane 1', pincode: '411026', defaultAddress: true },
    ],
    '/api/customer/orders/cash-limit': { left: null },
    '/api/my/loyalty': { enabled: false, balance: 0 },
  })
  await page.route(/\/api\/customer\/orders(\?.*)?$/, (route) => {
    if (route.request().method() === 'POST') {
      placed.push(route.request().postDataJSON())
      return json(route, past(503, 'Tomato'), 201)
    }
    const words = new URL(route.request().url()).searchParams.get('q')
    return json(route, words === 'भेंडी' ? [past(501, 'Okra')] : [past(502, 'Tomato')])
  })
  const choices = page.getByRole('radiogroup', { name: 'If a vegetable runs out' })

  await page.goto('/shop')
  await page.getByRole('button', { name: /^add/i }).first().click()
  await page.locator('[data-cart-target]:visible').first().click()
  await choices.getByRole('radio', { name: /^Call me/ }).click()
  await page.getByRole('button', { name: 'Proceed to checkout' }).click()

  await expect(page).toHaveURL(/\/shop\/checkout/)
  await expect(choices.getByRole('radio')).toHaveCount(1)
  await expect(choices.getByRole('radio', { name: /^Call me/ })).toBeChecked()
  await page.getByRole('button', { name: /place order/i }).click()
  await expect.poll(() => placed.map((order) => order.ifUnavailable)).toEqual(['CALL'])

  await page.goto('/shop/orders')
  await expect(page.getByRole('heading', { name: '#502' })).toBeVisible()
  await page.getByRole('searchbox').fill('भेंडी')
  await expect(page.getByRole('heading', { name: '#501' })).toBeVisible()
  await expect(page.getByRole('heading', { name: '#502' })).toBeHidden()
})

test('a guest fills the cart from a dish, and "back" on the phone closes what is open', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const [size] = TOMATO.options
  await page.route(/\/api\//, (route) => json(route, []))
  await page.route('**/api/public/store-settings', (route) => json(route, SETTINGS))
  await page.route('**/api/public/vegetables', (route) =>
    json(route, [
      { ...TOMATO, id: 2, nameEn: 'Onion', options: [{ ...size, unitId: 20 }] },
      { ...TOMATO, id: 3, nameEn: 'Potato', options: [{ ...size, unitId: 30 }] },
    ]),
  )
  const panel = page.getByRole('dialog')

  await page.goto('/contact')
  await page.goto('/shop')
  // Some people tap twice on everything: it opens once, and "back" closes it.
  await page.getByTestId('dish-pohe').dblclick()
  await expect(page).toHaveURL(/\/shop\?dish=pohe$/)
  await expect(panel).toBeVisible()
  await page.goBack()
  await expect(panel).toBeHidden()
  await expect(page).toHaveURL(/\/shop$/)

  await page.getByTestId('dish-pohe').click()
  await panel.getByRole('button', { name: /close/i }).dblclick()
  await expect(panel).toBeHidden()
  await expect(page).toHaveURL(/\/shop$/)

  await page.getByTestId('dish-pohe').click()
  await panel.getByRole('button', { name: /^Add 2 to tokri/ }).dblclick()
  await expect(panel).toBeHidden()
  await page.getByRole('button', { name: /^See my tokri \(2\)/ }).click()
  await expect(panel.getByText('Potato', { exact: true })).toBeVisible()
  await page.goBack()
  await expect(panel).toBeHidden()

  // A link that somebody sent.
  await page.goto('/shop?veg=2')
  await expect(panel.getByRole('heading', { name: 'Onion' })).toBeVisible()
  await panel.getByRole('button', { name: /close/i }).click()
  await expect(page).toHaveURL(/\/shop$/)
})

test('a guest cooks with TazaTokri Chef and shops on while the pot is on the stove', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  const [size] = TOMATO.options
  await page.route(/\/api\//, (route) => json(route, []))
  await page.route('**/api/public/store-settings', (route) => json(route, SETTINGS))
  await page.route('**/api/public/vegetables', (route) =>
    json(route, [
      TOMATO,
      { ...TOMATO, id: 2, nameEn: 'Onion', options: [{ ...size, unitId: 20 }] },
      { ...TOMATO, id: 3, nameEn: 'Potato', options: [{ ...size, unitId: 30 }] },
      { ...TOMATO, id: 4, nameEn: 'Spinach (Palak)', options: [{ ...size, unitId: 40 }] },
    ]),
  )
  const recipe = (ai: boolean, text: string) => ({
    dish: 'pohe',
    ai,
    steps: [
      { text, minutes: 5 },
      { text: 'Serve hot.', minutes: 1 },
    ],
    tip: 'Only rinse the pohe.',
    menu: [{ id: 'tea', name: 'Tea', why: null }],
  })
  await page.route('**/api/public/chef/pohe?*', (route) =>
    json(route, { recipe: recipe(false, 'Our own words.'), home: [], chefIsIn: true }),
  )
  const asked: string[] = []
  await page.route('**/api/public/chef/pohe/for-you?*', (route) => {
    asked.push(new URL(route.request().url()).search)
    return json(route, recipe(true, 'Words for six people.'))
  })
  const panel = page.getByRole('dialog')
  const tomato = page.getByTestId('chef-open')

  await page.goto('/contact')
  await page.goto('/shop')
  await expect(page.getByTestId('healthy-tokri')).toBeVisible()
  await tomato.click()
  await expect(page).toHaveURL(/\/shop\?chef=1$/)
  await panel.getByRole('searchbox').fill('पोहे')
  await panel.getByTestId('menu-pohe').click()
  await expect(page).toHaveURL(/\/shop\?dish=pohe$/)
  await panel.getByRole('button', { name: 'Increase', exact: true }).click()
  await panel.getByRole('button', { name: 'Increase', exact: true }).click()
  await panel.getByTestId('chef-cook').click()
  await expect(panel.getByText('Words for six people.')).toBeVisible()
  // The dish and choices from our own lists, and nothing else.
  expect(asked).toEqual(['?lang=en&people=8&spice=MEDIUM&plain=false&quick=false'])

  await panel.getByRole('button', { name: 'Start cooking' }).click()
  await expect(panel.getByTestId('cook-step')).toContainText('Step 1 of 2')
  await panel.getByRole('button', { name: /^Timer: 5 min/ }).click()

  // "Back" leads page by page to the shop, and the tomato keeps the time.
  await page.goBack()
  await expect(page).toHaveURL(/\/shop\?dish=pohe$/)
  await page.goBack()
  await expect(page).toHaveURL(/\/shop\?chef=1$/)
  await page.goBack()
  await expect(panel).toBeHidden()
  await expect(page).toHaveURL(/\/shop$/)
  await expect(tomato).toHaveText(/^4:5\d$/)
  await tomato.click()
  await expect(page).toHaveURL(/\/shop\?cook=pohe$/)
  await expect(panel.getByText('Words for six people.')).toBeVisible()
})

test('customer pages fit a small phone in all three languages', async ({ page }) => {
  test.slow() // 18 pages, one after another
  await page.setViewportSize({ width: 360, height: 740 })
  await page.route(/\/api\//, (route) => json(route, []))
  await page.route('**/api/public/store-settings', (route) => json(route, SETTINGS))
  await page.route('**/api/public/vegetables', (route) => json(route, [TOMATO]))
  for (const lang of ['en', 'mr', 'hi']) {
    await page.goto('/')
    await page.evaluate((l) => localStorage.setItem('tazatokri-lang', l), lang)
    for (const path of ['/', '/shop', '/login', '/signup', '/privacy', '/contact']) {
      await page.goto(path)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.getByRole('heading').first()).toBeVisible()
      // The page that says "Something went wrong" has a heading too.
      await expect(page.getByRole('alert')).toHaveCount(0)
      const tooWide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(tooWide, `${path} in ${lang} slides sideways`).toBeLessThanOrEqual(0)
    }
  }
})
