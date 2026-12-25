import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ExternalLink, Save, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ErrorState } from '@/components/EmptyState'
import { Field } from '@/components/Field'
import { FormMessage } from '@/components/FormMessage'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toApiError } from '@/lib/api'
import { useSaveShopContact, useShopContact } from '../hooks'
import type { ShopContact } from '../types'

const FIELDS = ['legalName', 'complaintsName', 'phone', 'whatsapp', 'email', 'address'] as const
type FieldName = (typeof FIELDS)[number]
const EMPTY: Record<FieldName, string> = {
  legalName: '',
  complaintsName: '',
  phone: '',
  whatsapp: '',
  email: '',
  address: '',
}
const isPhone = (name: FieldName) => name === 'phone' || name === 'whatsapp'

/** The shop's details for the contact and policy pages. */
export function ShopContactCard() {
  const { t } = useTranslation()
  const query = useShopContact()
  const save = useSaveShopContact()
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!query.data) return
    const saved = query.data
    setForm({
      legalName: saved.legalName ?? '',
      complaintsName: saved.complaintsName ?? '',
      phone: saved.phone ?? '',
      whatsapp: saved.whatsapp ?? '',
      email: saved.email ?? '',
      address: saved.address ?? '',
    })
  }, [query.data])

  const handleSave = (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if ([form.phone, form.whatsapp].some((n) => n && !/^[6-9]\d{9}$/.test(n))) {
      setError(t('auth.invalidIndianMobile'))
      return
    }
    save.mutate(form satisfies ShopContact, {
      onSuccess: () => toast.success(t('shopContact.saved')),
      onError: (err) => setError(toApiError(err).message),
    })
  }

  if (query.isPending) return <div className="skeleton h-72 rounded-xl" />
  // Without the saved details the form would look empty, and saving would erase them.
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />

  return (
    <Panel
      title={t('shopContact.title')}
      description={t('shopContact.description')}
      icon={<Store className="text-primary" aria-hidden />}
    >
      <form onSubmit={handleSave} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((name) => (
            <Field
              key={name}
              id={`shop-${name}`}
              label={t(`shopContact.${name}`)}
              hint={name === 'complaintsName' ? t('shopContact.complaintsHint') : undefined}
              className={name === 'address' ? 'sm:col-span-2' : undefined}
            >
              <Input
                id={`shop-${name}`}
                type={isPhone(name) ? 'tel' : name === 'email' ? 'email' : 'text'}
                inputMode={isPhone(name) ? 'numeric' : undefined}
                maxLength={isPhone(name) ? 10 : name === 'address' ? 300 : 100}
                value={form[name]}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    [name]: isPhone(name) ? e.target.value.replace(/\D/g, '') : e.target.value,
                  }))
                }
              />
            </Field>
          ))}
        </div>
        <FormMessage tone="error">{error}</FormMessage>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="text-primary pointer-coarse:h-11">
            <Link to="/contact" target="_blank">
              <ExternalLink aria-hidden />
              {t('shopContact.preview')}
            </Link>
          </Button>
          <Button type="submit" className="max-sm:w-full" loading={save.isPending}>
            <Save aria-hidden />
            {t('shopContact.saveBtn')}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
