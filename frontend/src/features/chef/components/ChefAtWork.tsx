import { useEffect, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { VegetableFriend } from '@/features/catalog/components/VegetableFriend'
import { FRIENDS } from '@/features/catalog/friends'
import { Steam } from '@/features/dishes/components/Steam'
import { cn } from '@/lib/utils'

const THOUGHTS = ['look', 'taste', 'measure', 'write'] as const
const NEXT_THOUGHT_MS = 2200

/**
 * The tomato with its cook's hat stirs the pot, and the vegetables of the dish fly in. This is what somebody sees while
 * the AI writes the recipe, which takes a few seconds.
 */
export function ChefAtWork({
  slugs,
  people,
  className,
}: {
  /** The vegetables of the dish, by the name of their photo. */
  slugs: string[]
  people: number
  className?: string
}) {
  const { t } = useTranslation()
  const [thought, setThought] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setThought((now) => now + 1), NEXT_THOUGHT_MS)
    return () => clearInterval(timer)
  }, [])
  return (
    <div data-testid="chef-at-work" className={cn('text-center', className)}>
      <Kitchen slugs={slugs} />
      <p role="status" className="mt-2 min-h-6 text-sm font-semibold">
        {t(`chef.thought.${THOUGHTS[thought % THOUGHTS.length]}`, { people })}
      </p>
    </div>
  )
}

function Kitchen({ slugs }: { slugs: string[] }) {
  const flying = slugs.filter((slug) => FRIENDS[slug]).slice(0, 5)
  return (
    <span
      aria-hidden
      className="from-leaf-deep to-leaf-bright relative mx-auto block h-52 w-72 max-w-full overflow-hidden rounded-2xl bg-linear-to-b"
    >
      {/* Steam comes from behind the spoon, and the spoon goes behind the edge of the pot. */}
      <Steam className="absolute right-3 bottom-21 h-24 w-30" />
      <VegetableFriend
        slug="tomato"
        isChef
        gesture="stir"
        className="absolute bottom-0 left-0 h-48"
      />
      {flying.map((slug, i) => (
        <img
          key={slug}
          src={`/friends/${slug}.webp`}
          alt=""
          className="animate-toss-in absolute right-15 bottom-20 size-9 object-contain"
          style={
            {
              '--from': `${i % 2 === 0 ? -6 : 5}rem`,
              animationDelay: `${i * 0.7}s`,
              animationDuration: `${Math.max(3, flying.length) * 0.7}s`,
            } as CSSProperties
          }
        />
      ))}
      <Pot />
    </span>
  )
}

function Pot() {
  return (
    <svg viewBox="0 0 200 110" className="absolute right-0 bottom-0 w-38">
      <path
        d="M60 96L52 108M140 96L148 108"
        stroke="#3b2a20"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M22 44H6C-1 44-1 58 6 58H24M178 44H194C201 44 201 58 194 58H176"
        fill="none"
        stroke="#5b4636"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path d="M20 26H180L170 86C168 97 160 101 150 101H50C40 101 32 97 30 86Z" fill="#6f7a80" />
      <path d="M20 26H98L92 101H50C40 101 32 97 30 86Z" fill="#8b979d" />
      <rect x="12" y="18" width="176" height="15" rx="7.5" fill="#4d575c" />
      <g className="animate-friend-sway origin-bottom">
        <path
          d="M78 108C70 96 80 92 82 84C90 92 92 98 100 86C108 96 112 94 116 84C124 94 128 98 120 108Z"
          fill="#f59e0b"
        />
        <path
          d="M88 108C86 102 92 100 94 96C98 102 104 102 106 96C112 102 112 104 110 108Z"
          fill="#fde047"
        />
      </g>
    </svg>
  )
}
