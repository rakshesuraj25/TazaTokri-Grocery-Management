/** The days on which the shop is dressed up. The dates are those of the server's `festivals.json`; a test compares them. */
export const FESTIVE_DAYS = [
  { key: 'bhogi-2027', greeting: 'sankranti', from: '2027-01-14', to: '2027-01-15' },
  { key: 'gudi-padwa-2027', greeting: 'gudiPadwa', from: '2027-04-07', to: '2027-04-07' },
  { key: 'ganesh-chaturthi-2027', greeting: 'ganpati', from: '2027-09-04', to: '2027-09-04' },
  { key: 'dasara-2027', greeting: 'dasara', from: '2027-10-09', to: '2027-10-09' },
  { key: 'diwali-2027', greeting: 'diwali', from: '2027-10-29', to: '2027-10-31' },
] as const

export type FestiveGreeting = (typeof FESTIVE_DAYS)[number]['greeting']

export const festivalOn = (day: string): FestiveGreeting | null =>
  FESTIVE_DAYS.find(({ from, to }) => from <= day && day <= to)?.greeting ?? null
