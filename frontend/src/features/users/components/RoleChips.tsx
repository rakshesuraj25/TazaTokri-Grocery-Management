import { useTranslation } from 'react-i18next'
import type { Role } from '@/features/auth/types'
import { cn } from '@/lib/utils'

/** Which work a person does. At least one stays chosen. */
export function RoleChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly Role[]
  value: Role[]
  onChange: (roles: Role[]) => void
}) {
  const { t } = useTranslation()
  const toggle = (role: Role) => {
    const next = value.includes(role) ? value.filter((r) => r !== role) : [...value, role]
    if (next.length > 0) onChange(next)
  }
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((role) => {
          const active = value.includes(role)
          return (
            <label
              key={role}
              className={cn(
                'inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-full border px-3 text-sm font-semibold transition-colors pointer-coarse:min-h-11',
                active
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card hover:bg-secondary hover:border-primary/40',
              )}
            >
              <input
                type="checkbox"
                checked={active}
                onChange={() => toggle(role)}
                className="size-4 rounded"
              />
              {t(`roles.${role}`)}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
