interface Stop {
  address?: string | null
  pincode?: string | null
}

/** Google Maps takes the last stop and at most nine on the way. */
const MOST_STOPS = 10

/** Google Maps with the way to one address, or past several stops to the last one. */
export function mapsRoute(...stops: Stop[]): string {
  const places = stops
    .slice(0, MOST_STOPS)
    .map(({ address, pincode }) =>
      encodeURIComponent([address, pincode].filter(Boolean).join(', ')),
    )
  const last = places.pop() ?? ''
  const onTheWay = places.length > 0 ? `&waypoints=${places.join('%7C')}` : ''
  return `https://www.google.com/maps/dir/?api=1&destination=${last}${onTheWay}`
}
