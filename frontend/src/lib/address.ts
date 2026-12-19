/**
 * The delivery address with its pincode shown once. Saved order addresses usually end with the
 * pincode already, so it is only added when missing.
 */
export function formatAddressWithPincode(
  address: string | null | undefined,
  pincode: string | null | undefined,
): string {
  const text = address?.trim() ?? ''
  const pin = pincode?.trim() ?? ''
  if (!pin) return text
  if (!text) return pin
  const alreadyShown = text.split(/[^0-9]+/).includes(pin)
  return alreadyShown ? text : `${text}, ${pin}`
}
