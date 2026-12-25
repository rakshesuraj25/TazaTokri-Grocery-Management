import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from '@/lib/zod'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { EmptyState, ErrorState } from '@/components/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { ListSkeleton } from '@/components/Skeletons'
import { useAuthStore } from '@/features/auth/store'
import { toApiError } from '@/lib/api'
import { getCategoryTheme } from '@/lib/categoryTheme'
import { translateCategory } from '@/lib/i18nFormatters'
import { cn } from '@/lib/utils'
import { useCategories, useCreateCategory } from '../hooks'

const schema = z.object({
  name: z.string().trim().min(2).max(60),
})
type FormValues = z.infer<typeof schema>

export default function CategoriesPage() {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const isOwner = Boolean(user?.roles.includes('OWNER'))

  const categories = useCategories()
  const createCategory = useCreateCategory()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '' },
  })

  const onSubmit = (values: FormValues) => {
    setServerError(null)
    createCategory.mutate(
      { name: values.name.trim() },
      {
        onSuccess: () => {
          toast.success(t('staff.catalog.categorySaved'))
          reset()
        },
        onError: (err) => setServerError(toApiError(err).message),
      },
    )
  }

  return (
    <PageShell>
      <PageHeader
        title={t('staff.catalog.categories')}
        count={categories.data?.length}
        breadcrumbs={[
          { label: t('staff.catalog.title'), to: '/staff/catalog' },
          { label: t('staff.catalog.categories') },
        ]}
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[22rem_minmax(0,1fr)]">
        {isOwner && (
          <Panel
            title={t('staff.catalog.addCategory')}
            icon={<Plus className="text-primary" aria-hidden />}
          >
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="cat-name">{t('staff.catalog.categoryName')}</Label>
                <Input
                  id="cat-name"
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'cat-name-error' : undefined}
                  placeholder={t('categories.leafyGreens')}
                  {...register('name')}
                />
                {errors.name && (
                  <p
                    id="cat-name-error"
                    role="alert"
                    className="text-destructive text-xs font-medium"
                  >
                    {t('common.required')}
                  </p>
                )}
              </div>
              {serverError && (
                <p role="alert" className="text-destructive text-xs font-medium">
                  {serverError}
                </p>
              )}
              <Button type="submit" className="w-full" loading={createCategory.isPending}>
                {t('staff.catalog.addCategory')}
              </Button>
            </form>
          </Panel>
        )}

        <div className={isOwner ? undefined : 'lg:col-span-2'}>
          {categories.isPending ? (
            <ListSkeleton rows={4} />
          ) : categories.isError ? (
            <ErrorState onRetry={() => void categories.refetch()} />
          ) : categories.data.length === 0 ? (
            <EmptyState title={t('common.noData')} />
          ) : (
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-3">
              {categories.data.map((cat) => (
                <Card key={cat.id} asChild>
                  <li className="flex items-center justify-between gap-3 p-4">
                    <span className="flex min-w-0 items-center gap-2.5 font-semibold">
                      <span
                        aria-hidden
                        className={cn(
                          'size-2.5 shrink-0 rounded-full',
                          getCategoryTheme(cat.name).barClass,
                        )}
                      />
                      <span className="min-w-0 break-words">{translateCategory(cat.name, t)}</span>
                    </span>
                    <Badge variant={cat.active ? 'success' : 'outline'}>
                      {t(
                        cat.active
                          ? 'staff.catalog.categoryInUse'
                          : 'staff.catalog.categoryNotInUse',
                      )}
                    </Badge>
                  </li>
                </Card>
              ))}
            </ul>
          )}
        </div>
      </div>
    </PageShell>
  )
}
