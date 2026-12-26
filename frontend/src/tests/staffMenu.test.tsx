import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { render, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, useLocation } from 'react-router-dom'
import i18n from '@/i18n'
import { StaffMenu } from '@/components/layout/StaffMenu'
import { findOpenPage, searchStaffPages, useStaffNav } from '@/components/layout/staffNav'
import { useAuthStore } from '@/features/auth/store'
import { waitingWorkKey } from '@/features/orders/waitingWork'

const signIn = (role: 'OWNER' | 'STAFF') =>
  useAuthStore.setState({
    user: { userId: 1, fullName: 'Test Person', phone: '9000000000', roles: [role] },
  })

function Address() {
  return <p data-testid="address">{useLocation().pathname}</p>
}

const renderMenu = (at = '/staff/orders') => {
  const client = new QueryClient()
  client.setQueryData(waitingWorkKey, {})
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <StaffMenu />
        <Address />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

const pagesNow = () => renderHook(() => useStaffNav()).result.current.pages

describe('Staff menu search', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    signIn('OWNER')
  })

  it.each([
    ['stock', '/staff/stock'],
    ['Cash clos', '/staff/cash-closing'],
    ['galla', '/staff/cash-closing'],
    ['भाव मंडी', '/staff/mandi-prices'],
    ['तक्रार', '/staff/complaints'],
    ['शिकायत', '/staff/complaints'],
  ])('finds "%s" whatever language the menu is in', async (query, to) => {
    for (const lang of ['en', 'mr', 'hi']) {
      await i18n.changeLanguage(lang)
      expect(searchStaffPages(pagesNow(), query)[0]?.to).toBe(to)
    }
  })

  it('opens the first match with Enter and clears the search', async () => {
    const user = userEvent.setup()
    renderMenu()
    const box = screen.getByTestId('menu-search')
    await user.type(box, 'supplier')
    await user.keyboard('{Enter}')
    expect(screen.getByTestId('address')).toHaveTextContent('/staff/suppliers')
    expect(box).toHaveValue('')
  })

  it('moves through the matches with the arrow keys, and Escape clears', async () => {
    const user = userEvent.setup()
    renderMenu()
    const box = screen.getByTestId('menu-search')
    await user.type(box, 'price')
    const hits = within(screen.getByTestId('menu-search-results')).getAllByRole('link')
    expect(hits.length).toBeGreaterThan(1)
    await user.keyboard('{ArrowDown}')
    expect(hits[0]).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(hits[1]).toHaveFocus()
    await user.keyboard('{ArrowUp}{ArrowUp}')
    expect(box).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(box).toHaveValue('')
  })

  it('says so when nothing matches', async () => {
    const user = userEvent.setup()
    renderMenu()
    await user.type(screen.getByTestId('menu-search'), 'zzzz')
    expect(screen.getByRole('status')).toHaveTextContent(i18n.t('staff.menu.noMatch'))
  })

  it('never offers owner pages to staff, in the menu or in the search', () => {
    signIn('STAFF')
    const pages = pagesNow()
    for (const to of ['/staff/dashboard', '/staff/pricing', '/staff/cash-closing', '/staff/users'])
      expect(pages.map((page) => page.to)).not.toContain(to)
    expect(searchStaffPages(pages, 'cash closing')).toEqual([])
    expect(pages.map((page) => page.to)).toContain('/staff/sale')
  })

  it('keeps the parent line lit on a page that has no line of its own', () => {
    const pages = pagesNow()
    expect(findOpenPage(pages, '/staff/catalog/new')?.under).toBe('/staff/catalog')
    expect(findOpenPage(pages, '/staff/suppliers/4')?.under).toBe('/staff/suppliers')
  })

  it('only links to pages the router knows, and names all of them', () => {
    const router = fs.readFileSync(path.resolve(process.cwd(), 'src/app/router.tsx'), 'utf8')
    for (const page of pagesNow()) {
      expect(router, page.to).toContain(`path: '${page.to}'`)
      expect(page.label).not.toMatch(/^(nav|staff|combos)\./)
    }
  })
})
