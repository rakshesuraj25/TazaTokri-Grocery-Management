import { useState } from 'react'

/** The last thing there was. A panel that closes shows it until the panel is gone, instead of going empty first. */
export function useLast<T>(value: T | undefined): T | undefined {
  const [last, setLast] = useState(value)
  if (value !== undefined && value !== last) setLast(value)
  return value ?? last
}
