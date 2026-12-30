import { Carrot, CookingPot } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { PageShell } from '@/components/layout/PageShell'
import { PageHeader } from '@/components/PageHeader'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { DishPhotoList } from '@/features/dishes/components/DishPhotoList'
import { ProductsTabs } from '../components/ProductsTabs'
import { VegetablePhotoList } from '../components/VegetablePhotoList'

/** The photos that customers see. Each one stays until the owner puts a photo from the camera or the gallery there. */
export default function CatalogImagesPage() {
  const { t } = useTranslation()
  const [params, setParams] = useSearchParams()
  const show = params.get('show') === 'dishes' ? 'dishes' : 'vegetables'

  return (
    <PageShell>
      <PageHeader
        title={t('staff.catalog.imagesTitle')}
        breadcrumbs={[
          { label: t('staff.catalog.title'), to: '/staff/catalog' },
          { label: t('staff.catalog.imagesTitle') },
        ]}
        tabs={<ProductsTabs />}
      />
      <p className="text-muted-foreground text-sm">{t('staff.catalog.imagesHint')}</p>

      <Tabs
        value={show}
        onValueChange={(next) =>
          setParams(next === 'dishes' ? { show: 'dishes' } : {}, { replace: true })
        }
      >
        <TabsList>
          <TabsTrigger value="vegetables" className="gap-1.5">
            <Carrot className="size-4" aria-hidden />
            {t('staff.catalog.photo.vegetables')}
          </TabsTrigger>
          <TabsTrigger value="dishes" className="gap-1.5">
            <CookingPot className="size-4" aria-hidden />
            {t('staff.catalog.photo.dishes')}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="vegetables" className="space-y-4">
          <VegetablePhotoList />
        </TabsContent>
        <TabsContent value="dishes" className="space-y-4">
          <DishPhotoList />
        </TabsContent>
      </Tabs>
    </PageShell>
  )
}
