import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { RouterProvider } from 'react-router-dom'
import { router } from './router'
import { Providers } from './providers'
import { useMe } from '@/features/auth/hooks'
import { takeOtherAccountNotice } from '@/features/auth/otherTab'
import { toast } from 'sonner'

function SessionRestore() {
  const { t } = useTranslation()
  useMe()
  useEffect(() => {
    const name = takeOtherAccountNotice()
    if (name) toast.info(t('auth.otherAccount', { name }), { duration: 12_000 })
  }, [t])
  return null
}

export function App() {
  return (
    <Providers>
      <SessionRestore />
      <RouterProvider router={router} />
    </Providers>
  )
}
