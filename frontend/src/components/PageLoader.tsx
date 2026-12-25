import { useTranslation } from 'react-i18next'

/** Full-page skeleton shown while a lazy route chunk loads. */
export function PageLoader() {
  const { t } = useTranslation()
  return (
    <div
      className="mx-auto w-full max-w-[120rem] space-y-4 px-3 py-4 sm:px-4 lg:px-5 2xl:px-6"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{t('common.loading')}</span>
      <div className="skeleton h-8 w-48" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-24" />
        ))}
      </div>
      <div className="skeleton h-96" />
    </div>
  )
}
