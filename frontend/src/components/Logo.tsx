import { cn } from '@/lib/utils'

export type LogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const MARK_SIZE_CLASSES: Record<LogoSize, string> = {
  xs: 'size-5',
  sm: 'size-7',
  md: 'size-9',
  lg: 'size-12',
  xl: 'size-16',
}

export interface LogoMarkProps {
  size?: LogoSize
  className?: string
  /** Set true when paired beside visible wordmark text */
  decorative?: boolean
  label?: string
}

/**
 * Our symbol: a woven tokri (basket) full of fresh vegetables, clear even at 20px.
 * The same drawing is in public/icons (browser tab, home screen, phone alerts).
 */
export function LogoMark({
  size = 'md',
  className,
  decorative = false,
  label = 'TazaTokri',
}: LogoMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('shrink-0', MARK_SIZE_CLASSES[size], className)}
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      data-testid="tazatokri-logo-mark"
    >
      {/* Two fresh leaves behind */}
      <path
        d="M34 31C32.5 19 39 9.5 52 7.5C53.5 20.5 46 30.5 34 31Z"
        fill="#2D7A4F"
        className="dark:fill-[#4caf7a]"
      />
      <path
        d="M36.5 27C40 20.5 44 15.5 48.5 11.8"
        stroke="#BFE3CC"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        d="M24 30C19.5 21.5 14.5 17.5 7.5 17.5C9 26 15 31 24 30Z"
        fill="#58B07D"
        className="dark:fill-[#7fd0a0]"
      />
      {/* A ripe tomato */}
      <circle cx="27.5" cy="23.5" r="10.5" fill="#DB4A31" />
      <path
        d="M20.4 23.4C20.6 20.6 21.9 18.4 24 17.1"
        stroke="#F7B3A3"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M28.6 15.6C28.4 13.6 28.9 11.8 30.3 10.4"
        stroke="#1F5C39"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M28.6 14.6C31 13.2 33.8 13.6 35.6 15.6C33.6 15.9 32.2 16.6 31.2 17.9C30.3 17.3 29.5 17 28.6 17C27.6 17 26.7 17.4 25.9 18.1C24.9 16.8 23.4 16 21.4 15.8C23.2 13.7 26.1 13.2 28.6 14.6Z"
        fill="#1F5C39"
      />
      {/* The tokri: body, weave and braided rim */}
      <path
        d="M10.5 33H53.5L48.2 52.4C47.5 54.8 45.3 56.5 42.8 56.5H21.2C18.7 56.5 16.5 54.8 15.8 52.4L10.5 33Z"
        fill="#F1D9B0"
        stroke="#7A4526"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M13.4 42H50.6M15.8 49.4H48.2"
        stroke="#B9793F"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M23.4 36.5L25.4 55M32 36.5V55M40.6 36.5L38.6 55"
        stroke="#7A4526"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity=".75"
      />
      <rect
        x="7"
        y="28.6"
        width="50"
        height="7.6"
        rx="3.8"
        fill="#E9A92B"
        stroke="#7A4526"
        strokeWidth="2.4"
      />
      <path
        d="M15 34.4L18.4 30.4M23.4 34.4L26.8 30.4M31.8 34.4L35.2 30.4M40.2 34.4L43.6 30.4M48 34.4L51.4 30.4"
        stroke="#B9731A"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

/** Our name in two colours: what is fresh, and what it comes in. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn('font-display text-foreground leading-none whitespace-nowrap', className)}>
      Taza
      <span className="text-rani in-[.on-green]:text-primary in-data-board:text-tag">Tokri</span>
    </span>
  )
}

export interface LogoProps {
  size?: 'sm' | 'md' | 'lg'
  /** Shows Devanagari wordmark "ताजा टोकरी" alongside or below "TazaTokri" */
  showDevanagari?: boolean
  layout?: 'inline' | 'stacked'
  className?: string
  wordmarkClassName?: string
}

const WORDMARK_SIZE: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-2xl',
  md: 'text-[1.75rem]',
  lg: 'text-4xl',
}

/**
 * Full TazaTokri brand lockup: woven tokri mark + wordmark ("TazaTokri" / "ताजा टोकरी").
 */
export function Logo({
  size = 'md',
  showDevanagari = false,
  layout = 'inline',
  className,
  wordmarkClassName,
}: LogoProps) {
  const markSize: LogoSize = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md'

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2.5 select-none',
        layout === 'stacked' && 'flex-col gap-1.5 text-center',
        className,
      )}
      data-testid="tazatokri-logo"
    >
      <LogoMark size={markSize} decorative />
      <span
        className={cn(
          'flex flex-col leading-none',
          layout === 'inline' ? 'items-start' : 'items-center',
        )}
      >
        <Wordmark className={cn(WORDMARK_SIZE[size], wordmarkClassName)} />
        {showDevanagari && (
          <span
            lang="mr"
            className={cn(
              'text-muted-foreground -mt-0.5 text-[11px] font-semibold tracking-normal',
              // On a dark board both lines need the light colour.
              wordmarkClassName && [wordmarkClassName, 'opacity-80'],
            )}
          >
            ताजा टोकरी
          </span>
        )}
      </span>
    </span>
  )
}

/** The logo of a top bar. On a phone too small for it, or with larger text, only the basket is seen. */
export function BarLogo() {
  return (
    <Logo
      size="sm"
      wordmarkClassName="max-[399px]:text-xl max-[359px]:sr-only in-[.large-text]:max-[449px]:sr-only"
    />
  )
}
