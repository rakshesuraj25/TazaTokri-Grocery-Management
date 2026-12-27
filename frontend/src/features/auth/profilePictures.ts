/** Our own vegetable photos, for everybody who does not want to use a photo of themselves. */
export const PROFILE_PICTURES = [
  'tomato',
  'carrot',
  'brinjal',
  'broccoli',
  'lemon',
  'sweet-corn',
  'capsicum',
  'onion',
  'pumpkin',
  'beetroot',
  'cauliflower',
] as const

/** True when the picture is a person's own photo. The server gives it a new name each time. */
export const isOwnPhoto = (picture?: string | null): picture is string =>
  !!picture?.startsWith('photo-')
