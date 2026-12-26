import { useState, type ChangeEvent } from 'react'
import { Camera, Check, ImageUp, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { FormMessage } from '@/components/FormMessage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useUpdateProfile } from '../hooks'
import { isOwnPhoto, PROFILE_PICTURES } from '../profilePictures'
import { useAuthStore } from '../store'
import { FitOwnPhoto } from './FitOwnPhoto'
import { ProfilePicture } from './ProfilePicture'

const FILE_BUTTON = 'has-focus-visible:ring-ring/40 flex-1 cursor-pointer has-focus-visible:ring-3'

/** A picture for the profile: your own photo, one of our vegetables, or the first letter of your name. */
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
  const roles = useAuthStore((s) => s.user?.roles) ?? []
  const [photo, setPhoto] = useState<File | null>(null)
  const [unreadable, setUnreadable] = useState(false)

  const isOwner = roles.includes('OWNER')
  const isTeam = !isOwner && roles.some((role) => role !== 'CUSTOMER')

  const close = () => {
    setPhoto(null)
    setUnreadable(false)
    onClose()
  }
  const saved = () => {
    toast.success(t('account.pictureSaved'))
    close()
  }
  const takeFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // so that the same photo can be chosen again
    if (!file) return
    setUnreadable(false)
    setPhoto(file)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t(photo ? 'account.photo.fit' : 'account.changePicture')}</DialogTitle>
          <DialogDescription>
            {t(photo ? 'account.photo.fitHint' : 'account.pictureHint')}
          </DialogDescription>
        </DialogHeader>

        {photo ? (
          <FitOwnPhoto
            photo={photo}
            onUnreadable={() => {
              setPhoto(null)
              setUnreadable(true)
            }}
            onBack={() => setPhoto(null)}
            onSaved={saved}
          />
        ) : (
          <>
            <div className="bg-surface-subtle space-y-2 rounded-xl border p-3">
              <div className="flex items-center gap-3">
                {isOwnPhoto(picture) && (
                  <ProfilePicture
                    name={name}
                    picture={picture}
                    className="ring-primary size-16 ring-3"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-wrap gap-2">
                  <Button asChild className={FILE_BUTTON}>
                    <label>
                      <ImageUp aria-hidden />
                      {t('account.photo.choose')}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={takeFile}
                        className="sr-only"
                      />
                    </label>
                  </Button>
                  {/* On a PC this would only open the same window of files again. */}
                  <Button
                    asChild
                    variant="outline"
                    className={cn(FILE_BUTTON, 'hidden pointer-coarse:inline-flex')}
                  >
                    <label>
                      <Camera aria-hidden />
                      {t('account.photo.take')}
                      <input
                        type="file"
                        accept="image/*"
                        capture="user"
                        onChange={takeFile}
                        className="sr-only"
                      />
                    </label>
                  </Button>
                </div>
              </div>
              {unreadable && (
                <FormMessage tone="error">{t('account.photo.unreadable')}</FormMessage>
              )}
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {t(isTeam ? 'account.photo.youAndOwner' : 'account.photo.onlyYou')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-x-2 gap-y-3 min-[400px]:grid-cols-4">
              {['', ...PROFILE_PICTURES].map((option) => {
                const isChosen = (picture ?? '') === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={isChosen}
                    disabled={save.isPending}
                    onClick={() => save.mutate({ avatar: option }, { onSuccess: saved })}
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
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
