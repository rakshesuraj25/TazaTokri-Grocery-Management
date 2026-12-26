import { useState, type FormEvent } from 'react'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useUpdateProfile } from '../hooks'

/** The person's name with a pencil to change it. `hint` says where the name is used. */
export function ProfileName({ name, hint }: { name: string; hint: string }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState<string | null>(null)
  const save = useUpdateProfile()

  if (draft === null) {
    return (
      <div className="flex items-center gap-1">
        <h2 className="min-w-0 text-lg leading-tight font-bold break-words">{name}</h2>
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
    const fullName = draft.trim()
    if (!fullName) return
    save.mutate(
      { fullName },
      {
        onSuccess: () => {
          setDraft(null)
          toast.success(t('account.nameSaved'))
        },
      },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-2 pb-2">
      <Field id="profile-name" label={t('account.yourName')} hint={hint}>
        <Input
          id="profile-name"
          value={draft}
          maxLength={100}
          autoComplete="name"
          autoFocus
          onChange={(event) => setDraft(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={!draft.trim()} loading={save.isPending}>
          {t('common.save')}
        </Button>
        <Button type="button" variant="outline" size="sm" onClick={() => setDraft(null)}>
          {t('common.cancel')}
        </Button>
      </div>
    </form>
  )
}
