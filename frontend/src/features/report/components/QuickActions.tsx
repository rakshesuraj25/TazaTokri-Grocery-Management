import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Check, Pencil } from 'lucide-react'
import { useStaffNav, type StaffPage } from '@/components/layout/staffNav'
import { SidePanel, SidePanelBody, SidePanelFooter } from '@/components/SidePanel'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const SAVED = 'tazatokri.quick-actions'
const MOST = 8
/** Until the owner chooses. */
const USUAL = [
  '/staff/quick-entry',
  '/staff/catalog/new',
  '/staff/purchases/new',
  '/staff/orders',
  '/staff/stock',
  '/staff/cash-closing',
  '/staff/suppliers',
  '/staff/users',
]

function readSaved(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED) ?? 'null')
    return Array.isArray(saved) ? saved.filter((to) => typeof to === 'string') : USUAL
  } catch {
    return USUAL
  }
}

/** The owner's own row of buttons to the pages used most. The choice stays on this phone or PC. */
export function QuickActions() {
  const { t } = useTranslation()
  const { groups, pages } = useStaffNav()
  const [chosen, setChosen] = useState(readSaved)
  const [isChoosing, setIsChoosing] = useState(false)
  const shown = chosen
    .map((to) => pages.find((page) => page.to === to))
    .filter((page): page is StaffPage => page !== undefined)

  const change = (next: string[]) => {
    setChosen(next)
    try {
      localStorage.setItem(SAVED, JSON.stringify(next))
    } catch {
      /* private mode: stays for this visit */
    }
  }

  return (
    <section
      aria-labelledby="quick-actions"
      className="no-scrollbar -mx-3 flex items-center gap-2 overflow-x-auto px-3 sm:mx-0 sm:flex-wrap sm:px-0"
    >
      <h2 id="quick-actions" className="text-muted-foreground shrink-0 pr-1 text-sm font-semibold">
        {t('overview.quickActions')}
      </h2>
      {shown.map(({ to, icon: Icon, label }) => (
        <Button
          key={to}
          asChild
          size="sm"
          variant="outline"
          className="shrink-0 pointer-coarse:h-11"
        >
          <Link to={to}>
            <Icon aria-hidden />
            {label}
          </Link>
        </Button>
      ))}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        className="shrink-0 pointer-coarse:h-11"
        onClick={() => setIsChoosing(true)}
      >
        <Pencil aria-hidden />
        {t('overview.chooseButtons')}
      </Button>

      <SidePanel
        open={isChoosing}
        onOpenChange={setIsChoosing}
        title={t('overview.chooseButtons')}
        subtitle={t('overview.chooseButtonsHint', { most: MOST })}
      >
        <SidePanelBody>
          {groups.map((group) => (
            <section key={group.id} className="space-y-2">
              <h3 className="text-muted-foreground text-sm font-semibold">{group.heading}</h3>
              <div className="flex flex-wrap gap-2">
                {pages
                  .filter((page) => page.group === group.heading)
                  .map(({ to, icon: Icon, label }) => {
                    const isOn = chosen.includes(to)
                    return (
                      <button
                        key={to}
                        type="button"
                        aria-pressed={isOn}
                        disabled={!isOn && shown.length >= MOST}
                        onClick={() =>
                          change(isOn ? chosen.filter((c) => c !== to) : [...chosen, to])
                        }
                        className={cn(
                          'flex min-h-11 items-center gap-2 rounded-lg border px-3 text-left text-sm font-medium transition-colors disabled:opacity-50',
                          isOn
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'bg-card border-input hover:bg-secondary',
                        )}
                      >
                        {isOn ? (
                          <Check className="size-4 shrink-0" aria-hidden />
                        ) : (
                          <Icon className="size-4 shrink-0" aria-hidden />
                        )}
                        {label}
                      </button>
                    )
                  })}
              </div>
            </section>
          ))}
        </SidePanelBody>
        <SidePanelFooter>
          <div className="flex justify-between gap-3">
            <Button type="button" variant="outline" onClick={() => change(USUAL)}>
              {t('overview.usualButtons')}
            </Button>
            <Button type="button" onClick={() => setIsChoosing(false)}>
              {t('common.done')}
            </Button>
          </div>
        </SidePanelFooter>
      </SidePanel>
    </section>
  )
}
