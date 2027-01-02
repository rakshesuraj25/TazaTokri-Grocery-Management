/**
 * Date/time helpers scoped to Asia/Kolkata timezone.
 */
import { addDays, format, getDaysInMonth, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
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

/**
 * The server writes the shop's time without a zone ("2027-01-02T21:14:00"). Read as Indian time, it is also right on a
 * phone that is set to another country.
 */
function toMoment(date: string | Date): Date {
  if (typeof date !== 'string') return date
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return parseISO(`${date}T00:00:00+05:30`)
  return parseISO(/(Z|[+-]\d{2}:?\d{2})$/i.test(date) ? date : `${date}+05:30`)
}

/** Get today's date string in YYYY-MM-DD format (IST). */
export function todayIST(): string {
  return formatInTimeZone(new Date(), IST, 'yyyy-MM-dd')
}

/** The day of a moment in the shop's time, as YYYY-MM-DD. */
export function toISTDay(moment: Date): string {
  return formatInTimeZone(moment, IST, 'yyyy-MM-dd')
}

/** Add or subtract days from a YYYY-MM-DD date string and return YYYY-MM-DD. */
export function addDaysIST(isoDate: string, days: number): string {
  const base = parseISO(isoDate)
  return format(addDays(base, days), 'yyyy-MM-dd')
}

/** Format a date string or Date to a human-readable IST date. */
export function fmtDate(date: string | Date): string {
  const d = toMoment(date)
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
  const d = toMoment(date)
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

/** The days of a "2026-12" month in order; `null` fills the week before the first one. Weeks start on Sunday. */
export function monthDays(month: string): (string | null)[] {
  const first = parseISO(`${month}-01`)
  const empty = Array.from({ length: first.getDay() }, () => null)
  const days = Array.from(
    { length: getDaysInMonth(first) },
    (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
  )
  return [...empty, ...days]
}

/** Short names of the days from Sunday to Saturday, in the active language. */
export function weekdayNames(): string[] {
  const lang = activeLang()
  const style = new Intl.DateTimeFormat(lang === 'en' ? 'en-IN' : intlLocaleTag(lang), {
    weekday: 'short',
    timeZone: 'UTC',
  })
  // 1 February 2026 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => style.format(Date.UTC(2026, 1, 1 + i)))
}

/** Format an ISO datetime to IST time. */
export function fmtTime(date: string | Date): string {
  const d = toMoment(date)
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
  const d = toMoment(date)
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
