/**
 * For useInfiniteQuery on a list the server sends in parts of `size` rows: there is a next part as long as
 * the last one came back full.
 */
export function nextPageOf(size: number) {
  return (lastPart: unknown[], allParts: unknown[]) =>
    lastPart.length < size ? undefined : allParts.length
}
