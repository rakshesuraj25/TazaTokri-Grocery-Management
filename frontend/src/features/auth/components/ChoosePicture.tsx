import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useUpdateProfile } from '../hooks'
import { PROFILE_PICTURES } from '../profilePictures'
import { ProfilePicture } from './ProfilePicture'

/** A picture for the profile: one of our vegetables, or the first letter of the name. */
export function ChoosePicture({
  name,
  picture,
  open,
  onClose,
}: {
  name: string
  picture?: string | null
  open: boolean
  onClose: () => void
}) {
  const { t } = useTranslation()
  const save = useUpdateProfile()
  const choose = (avatar: string) =>
    save.mutate(
      { avatar },
      {
        onSuccess: () => {
          toast.success(t('account.pictureSaved'))
          onClose()
        },
      },
    )

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('account.changePicture')}</DialogTitle>
          <DialogDescription>{t('account.pictureHint')}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-x-2 gap-y-3 min-[400px]:grid-cols-4">
          {['', ...PROFILE_PICTURES].map((option) => {
            const isChosen = (picture ?? '') === option
            return (
              <button
                key={option}
                type="button"
                aria-pressed={isChosen}
                disabled={save.isPending}
                onClick={() => choose(option)}
                className="hover:bg-secondary flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center text-xs leading-tight font-medium transition-colors"
              >
                <span className="relative">
                  <ProfilePicture
                    name={name}
                    picture={option}
                    className={cn('size-16 text-2xl', isChosen && 'ring-primary ring-3')}
                  />
                  {isChosen && (
                    <span className="bg-primary text-primary-foreground absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full">
                      <Check className="size-4" aria-hidden />
                    </span>
                  )}
                </span>
                {t(option ? `account.pictures.${option}` : 'account.pictureLetter')}
              </button>
            )
          })}
        </div>
      </DialogContent>
    </Dialog>
  )
}
