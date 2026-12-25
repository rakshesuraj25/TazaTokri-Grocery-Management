import { useState, type FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toApiError } from '@/lib/api'
import { accountApi } from '../api'
import { useAuthStore } from '../store'

/** The owner's account is made by the system with a stand-in name, so the owner can put their own name here. */
export function OwnerName({ name }: { name: string }) {
  const { t } = useTranslation()
  const roles = useAuthStore((s) => s.user?.roles ?? [])
  const syncFromMe = useAuthStore((s) => s.syncFromMe)
  const [draft, setDraft] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: (fullName: string) => accountApi.updateOwnerName({ fullName }),
    onSuccess: ({ fullName }) => {
      syncFromMe({ roles, fullName })
      setDraft(null)
      toast.success(t('account.nameSaved'))
    },
    onError: (error) => toast.error(toApiError(error).message),
  })

  if (draft === null) {
    return (
      <div className="flex items-center gap-1">
        <h2 className="text-base leading-tight font-bold break-words">{name}</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="-my-2 shrink-0"
          aria-label={t('account.changeName')}
          title={t('account.changeName')}
          onClick={() => setDraft(name)}
        >
          <Pencil className="size-4" aria-hidden />
        </Button>
      </div>
    )
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim()) save.mutate(draft.trim())
  }

  return (
    <form onSubmit={submit} className="space-y-2 pb-2">
      <Field id="owner-name" label={t('account.yourName')} hint={t('account.nameHint')}>
        <Input
          id="owner-name"
          value={draft}
          maxLength={100}
          autoComplete="name"
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!draft.trim() || save.isPending}>
          {t('common.save')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setDraft(null)}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}
