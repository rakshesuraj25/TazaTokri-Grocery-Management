import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ChefHat, Timer } from 'lucide-react'
import { AiMark, AiSpark } from '@/components/AiMark'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { VegetableFriend, type Gesture } from '@/features/catalog/components/VegetableFriend'
import { useShopPanel } from '@/features/catalog/useShopPanel'
import { useCookAlarm } from '@/features/chef/useCookAlarm'
import { useReadingDown } from '@/hooks/useReadingDown'
import { cn } from '@/lib/utils'
import {
  isQuietPage,
  OPEN_ASSISTANT,
  openAssistant,
  useAssistantStatus,
  useTalking,
  wasAssistantUsedToday,
} from '../hooks'

/** The tomato of the team at the bottom right: it opens TazaTokri AI. */
export function StaffTomato() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const isTalking = useTalking((s) => s.isTalking)
  const isFresh = useIsFresh()
  if (!useAssistantStatus().data?.enabled) return null
  return (
    <Tomato
      label={t('assistant.title')}
      title={t('assistant.open')}
      isFresh={isFresh}
      isSmall={isQuietPage(pathname)}
      // A vegetable is speaking right here. It hops into this button when it goes.
      className={cn(isTalking && 'invisible')}
      data-testid="assistant-open"
      onClick={() => openAssistant()}
    />
  )
}

/**
 * The tomato of the shop. With its cook's hat it is TazaTokri Chef, for everybody. Who works here and may ask the
 * assistant chooses between the two.
 */
export function ShopTomato() {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { open } = useShopPanel()
  const hasAssistant = useAssistantStatus().data?.enabled ?? false
  const isFresh = useIsFresh()
  const isInShop = pathname === '/' || pathname === '/shop'

  const openChef = useCallback(
    (dish?: string) => {
      const [panel, id] = dish ? (['cook', dish] as const) : (['chef', 1] as const)
      if (isInShop) open(panel, id)
      else void navigate(`/shop?${panel}=${id}`)
    },
    [isInShop, navigate, open],
  )
  const cooking = useCookAlarm(openChef)

  // Nobody should be talked to while they order.
  if (pathname.startsWith('/shop/checkout')) return null

  const chef = {
    isChef: true,
    label: cooking ? cooking.left : t('chef.name'),
    title: t('chef.hint'),
    isCounting: cooking !== undefined,
  }
  if (!hasAssistant || cooking) {
    return <Tomato {...chef} data-testid="chef-open" onClick={() => openChef(cooking?.dish)} />
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Tomato
          label={t('assistant.title')}
          title={t('assistant.open')}
          isFresh={isFresh}
          data-testid="assistant-open"
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end" className="w-72 rounded-2xl p-1.5">
        <DropdownMenuItem
          data-testid="choose-assistant"
          className="min-h-14 gap-3 rounded-xl [&_svg]:size-5"
          onSelect={() => openAssistant()}
        >
          <AiMark isAlive />
          <Choice name={t('assistant.title')} hint={t('assistant.hint')} />
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="choose-chef"
          className="min-h-14 gap-3 rounded-xl [&_svg]:size-5"
          onSelect={() => openChef()}
        >
          <span className="bg-tomato flex size-8 shrink-0 items-center justify-center rounded-lg text-white">
            <ChefHat aria-hidden />
          </span>
          <Choice name={t('chef.name')} hint={t('chef.hint')} />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function Choice({ name, hint }: { name: string; hint: string }) {
  return (
    <span className="min-w-0">
      <span className="block font-semibold">{name}</span>
      <span className="text-muted-foreground block text-xs">{hint}</span>
    </span>
  )
}

/** Until the assistant was opened once today, a light runs around the button. */
function useIsFresh() {
  const [isFresh, setIsFresh] = useState(() => !wasAssistantUsedToday())
  useEffect(() => {
    const onOpen = () => setIsFresh(false)
    window.addEventListener(OPEN_ASSISTANT, onOpen)
    return () => window.removeEventListener(OPEN_ASSISTANT, onOpen)
  }, [])
  return isFresh
}

const GREETS_FOR_MS = 2600
const GREETS_EVERY_MS = 12_000

/** It waves when it comes, and now and then after that. */
function useGreeting(): Gesture {
  const [gesture, setGesture] = useState<Gesture>('wave')
  useEffect(() => {
    let rest = setTimeout(() => setGesture('rest'), GREETS_FOR_MS)
    let count = 0
    const again = setInterval(() => {
      count += 1
      setGesture(count % 3 === 0 ? 'cheer' : 'wave')
      rest = setTimeout(() => setGesture('rest'), GREETS_FOR_MS)
    }, GREETS_EVERY_MS)
    return () => {
      clearTimeout(rest)
      clearInterval(again)
    }
  }, [])
  return gesture
}

interface TomatoProps extends Omit<ComponentProps<'button'>, 'children'> {
  label: string
  isChef?: boolean
  isFresh?: boolean
  /** The label is a clock that runs. */
  isCounting?: boolean
  /** Only peeps in from the side, for pages where every bit of room counts. It does so by itself when somebody reads on. */
  isSmall?: boolean
}

/** A living tomato that stands on its name, above every bar at the bottom of the screen. While somebody reads on it steps aside. */
function Tomato({
  label,
  title,
  isChef = false,
  isFresh = false,
  isCounting = false,
  isSmall = false,
  className,
  ...button
}: TomatoProps) {
  const greeting = useGreeting()
  const isReading = useReadingDown()
  const isAside = !isCounting && (isSmall || isReading)
  return (
    <button
      type="button"
      aria-label={isCounting ? `${title}: ${label}` : label}
      title={title}
      {...button}
      className={cn(
        'group/tomato animate-grow-in fixed right-1.5 bottom-[calc(max(var(--dock,0px),env(safe-area-inset-bottom))+0.375rem)] z-30 flex origin-bottom-right flex-col items-center transition-[bottom,translate,right] duration-300 outline-none print:hidden',
        // Half behind the edge of the screen it covers no button and no price. It comes out for a mouse or the keyboard.
        isAside
          ? 'right-0 translate-x-[55%] hover:translate-x-0 focus-visible:translate-x-0'
          : 'sm:right-3.5',
        // While somebody makes a bill at the counter, nothing may stand in front of a price.
        'in-[:has([data-making-bill])]:hidden',
        className,
      )}
    >
      <VegetableFriend
        slug="tomato"
        isChef={isChef}
        gesture={isCounting ? 'stir' : greeting}
        className={cn(
          'drop-shadow-md transition-[height] duration-300 group-hover/tomato:scale-108 group-active/tomato:scale-95',
          isAside ? 'h-14 lg:h-16' : 'h-16 lg:h-22',
        )}
      />
      <span
        className={cn(
          'relative isolate -mt-1.5 block max-w-40 overflow-hidden rounded-full p-0.5 shadow-lg transition-[max-width,opacity] duration-300 group-focus-visible/tomato:ring-3',
          isAside && 'max-w-0 p-0 opacity-0',
        )}
      >
        {isFresh && (
          // A light that runs around the name.
          <span
            aria-hidden
            className="animate-ai-turn absolute -inset-x-1/4 top-1/2 -z-10 -mt-[75%] aspect-square bg-[conic-gradient(var(--color-primary)_55%,#fff,var(--color-turmeric),var(--color-primary)_98%)]"
          />
        )}
        <span
          className={cn(
            'flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap lg:px-3 lg:text-sm',
            isChef ? 'bg-rani-strong text-white' : 'bg-primary text-primary-foreground',
          )}
        >
          {isCounting ? (
            <Timer className="size-3.5" aria-hidden />
          ) : (
            <AiSpark className="size-3.5" isAlive={isFresh} />
          )}
          <span className={cn(isCounting && 'money-num')}>{label}</span>
        </span>
      </span>
    </button>
  )
}
