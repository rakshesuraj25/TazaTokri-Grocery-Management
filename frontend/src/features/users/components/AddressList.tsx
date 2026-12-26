import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { ErrorState } from '@/components/EmptyState'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toApiError } from '@/lib/api'
import { isPincodeServiceable } from '@/lib/businessRules'
import { useCustomerAddresses, useMakeDefaultAddress, useRemoveAddress } from '../hooks'
import type { CustomerAddress } from '../types'
import { AddAddressDialog } from './AddAddressDialog'

const showError = (error: unknown) => toast.error(toApiError(error).message)

/** The customer's addresses: add, change, take away, and choose the one checkout starts with. */
export function AddressList() {
  const { t } = useTranslation()
  const addresses = useCustomerAddresses()
  const makeDefault = useMakeDefaultAddress()
  const remove = useRemoveAddress()
  const [editing, setEditing] = useState<CustomerAddress | 'new' | null>(null)
  const [removing, setRemoving] = useState<CustomerAddress | null>(null)

  return (
    <Panel
      title={t('addresses.title')}
      icon={<MapPin className="text-primary" aria-hidden />}
      action={
        <Button size="sm" variant="outline" onClick={() => setEditing('new')}>
          <Plus aria-hidden />
          {t('addresses.add')}
        </Button>
      }
    >
      {addresses.isPending ? (
        <ListSkeleton rows={2} />
      ) : addresses.isError ? (
        <ErrorState onRetry={() => void addresses.refetch()} />
      ) : addresses.data.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t('checkout.noAddress')}</p>
      ) : (
        <ul className="divide-border/70 -my-2.5 divide-y">
          {addresses.data.map((address) => (
            <li key={String(address.id)} className="flex items-start gap-1 py-2.5">
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="text-sm font-bold break-words">{address.label}</span>
                  {address.defaultAddress && (
                    <Badge variant="secondary">{t('addresses.defaultBadge')}</Badge>
                  )}
                  {!isPincodeServiceable(address.pincode) && (
                    <Badge variant="destructive">{t('addresses.invalidPincode')}</Badge>
                  )}
                </div>
                <p className="text-muted-foreground text-sm break-words">
                  {[address.line1, address.line2, address.landmark].filter(Boolean).join(', ')} —{' '}
                  {address.pincode}
                </p>
                {!address.defaultAddress && (
                  <button
                    type="button"
                    disabled={makeDefault.isPending}
                    onClick={() => makeDefault.mutate(address.id, { onError: showError })}
                    className="tap-area text-primary text-sm font-semibold hover:underline disabled:opacity-50"
                  >
                    {t('addresses.makeDefault')}
                  </button>
                )}
              </div>
              <div className="-my-1 flex shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('addresses.edit')}: ${address.label}`}
                  title={t('addresses.edit')}
                  onClick={() => setEditing(address)}
                >
                  <Pencil aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`${t('addresses.remove')}: ${address.label}`}
                  title={t('addresses.remove')}
                  className="hover:text-tomato"
                  onClick={() => setRemoving(address)}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <AddAddressDialog
          open
          address={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}

      <Dialog open={removing !== null} onOpenChange={(open) => !open && setRemoving(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('addresses.remove')}</DialogTitle>
            <DialogDescription>
              {t('addresses.removeSure', { label: removing?.label })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRemoving(null)}>
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="destructive"
              loading={remove.isPending}
              onClick={() =>
                removing &&
                remove.mutate(removing.id, {
                  onSuccess: () => {
                    setRemoving(null)
                    toast.success(t('addresses.removed'))
                  },
                  onError: showError,
                })
              }
            >
              {t('addresses.remove')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  )
}
