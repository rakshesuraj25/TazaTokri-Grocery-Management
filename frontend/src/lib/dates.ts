/**
 * Date/time helpers scoped to Asia/Kolkata timezone.
 */
import { addDays, format, parseISO, isToday, isSameDay } from 'date-fns'
import { formatInTimeZone, toZonedTime } from 'date-fns-tz'
import i18n from '@/i18n'

const IST = 'Asia/Kolkata'

function activeLang(): 'en' | 'mr' | 'hi' {
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0]
  if (lang === 'mr') return 'mr'
  if (lang === 'hi') return 'hi'
  return 'en'
}

/** `nu-latn`: Marathi dates use the same digits (24, not २४) as every price and weight beside them. */
function intlLocaleTag(lang: 'mr' | 'hi'): string {
  return lang === 'mr' ? 'mr-IN-u-nu-latn' : 'hi-IN'
}

/** Get today's date string in YYYY-MM-DD format (IST). */
export function todayIST(): string {
  return formatInTimeZone(new Date(), IST, 'yyyy-MM-dd')
}

/** Add or subtract days from a YYYY-MM-DD date string and return YYYY-MM-DD. */
export function addDaysIST(isoDate: string, days: number): string {
  const base = parseISO(isoDate)
  return format(addDays(base, days), 'yyyy-MM-dd')
}

/** Format a date string or Date to a human-readable IST date. */
export function fmtDate(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  const lang = activeLang()
  if (lang === 'en') {
    return formatInTimeZone(d, IST, 'dd MMM yyyy')
  }
  return new Intl.DateTimeFormat(intlLocaleTag(lang), {
    timeZone: IST,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d)
}

/** Day and month only ("24 Dec"), for a chart or a list where the year is clear. */
export function fmtDayMonth(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  const lang = activeLang()
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : intlLocaleTag(lang), {
    timeZone: IST,
    day: 'numeric',
    month: 'short',
  }).format(d)
}

/** Format a month like "2026-12" as "December 2026" in the active language. */
export function fmtMonth(month: string): string {
  const d = parseISO(`${month}-01`)
  const lang = activeLang()
  if (lang === 'en') return format(d, 'MMMM yyyy')
  return new Intl.DateTimeFormat(intlLocaleTag(lang), { month: 'long', year: 'numeric' }).format(d)
}

/** Move a "2026-12" month by whole months. */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + delta
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/** Format an ISO datetime to IST time. */
export function fmtTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  const lang = activeLang()
  if (lang === 'en') {
    return formatInTimeZone(d, IST, 'h:mm a')
  }
  return new Intl.DateTimeFormat(intlLocaleTag(lang), {
    timeZone: IST,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

/** Format an ISO datetime to full IST datetime. */
export function fmtDateTime(date: string | Date): string {
  const d = typeof date === 'string' ? parseISO(date) : date
  const lang = activeLang()
  if (lang === 'en') {
    return formatInTimeZone(d, IST, 'dd MMM yyyy, h:mm a')
  }
  return new Intl.DateTimeFormat(intlLocaleTag(lang), {
    timeZone: IST,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d)
}

/** Check if an ISO datetime is today in IST. */
export function isDateToday(date: string | Date): boolean {
  const d = typeof date === 'string' ? parseISO(date) : date
  const ist = toZonedTime(d, IST)
  return isToday(ist)
}

/** Format as YYYY-MM-DD for API calls. */
export function toApiDate(date: Date): string {
  return formatInTimeZone(date, IST, 'yyyy-MM-dd')
}

/** Check if two dates are the same day in IST. */
export function isSameDayIST(a: Date, b: Date): boolean {
  return isSameDay(toZonedTime(a, IST), toZonedTime(b, IST))
}

/** Get current IST hour (0-23) for cutoff checks. */
export function currentHourIST(now: Date = new Date()): number {
  return Number(formatInTimeZone(now, IST, 'H'))
}

/** Get current minutes since midnight in IST (0-1439) for HH:mm cutoff checks. */
export function currentMinutesIST(now: Date = new Date()): number {
  const hhmm = formatInTimeZone(now, IST, 'HH:mm')
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/** Format duration in seconds as mm:ss countdown. */
export function fmtCountdown(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export { format, parseISO }
