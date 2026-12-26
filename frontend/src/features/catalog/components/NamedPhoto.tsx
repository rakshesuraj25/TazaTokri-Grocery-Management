import { VegetableImage } from '@/components/VegetableImage'
import { useVegetableName, type LocalizedNames } from '@/hooks/useVegetableName'

interface NamedPhotoProps {
  vegetable: LocalizedNames & { imageUrl?: string | null; category: string }
  /** How wide it is shown: keeps the download small. */
  shownWidth: string
  className?: string
  /** The photo has arrived, or its drawing is shown instead. */
  onReady: () => void
}

/** A photo with the vegetable's name on it, for the rows that pass by. */
export function NamedPhoto({ vegetable, shownWidth, className, onReady }: NamedPhotoProps) {
  const { name } = useVegetableName()

  return (
    <span className="relative block">
      <VegetableImage
        nameEn={vegetable.nameEn}
        imageUrl={vegetable.imageUrl}
        category={vegetable.category}
        alt=""
        size="card"
        shownWidth={shownWidth}
        className={className}
        onStatusChange={onReady}
      />
      <span className="bg-card/90 text-foreground absolute inset-x-1 bottom-1 line-clamp-2 rounded-md px-1 py-0.5 text-center text-xs leading-tight font-medium">
        {/* "Spinach (Palak)" does not fit on a small photo. */}
        {name(vegetable).replace(/\s*\(.*\)/, '')}
      </span>
    </span>
  )
}
