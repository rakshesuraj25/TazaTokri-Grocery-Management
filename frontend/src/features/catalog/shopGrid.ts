/**
 * Columns for product cards in the shop, by the width of the block they sit in (not of the screen): two on
 * a phone and up to eight on a big monitor. The parent needs the class `@container`.
 */
export const SHOP_GRID =
  'grid grid-cols-2 gap-2.5 @lg:grid-cols-3 @lg:gap-3 @4xl:grid-cols-4 @min-[68rem]:grid-cols-5 @min-[84rem]:grid-cols-6 @min-[104rem]:grid-cols-7 @min-[124rem]:grid-cols-8'

/**
 * The same card widths in one line that slides sideways. On a phone a part of the next card shows, so it is
 * clear that there is more.
 */
export const SHOP_SHELF =
  'grid grid-flow-col gap-2.5 @lg:gap-3 auto-cols-[calc((100%-1.25rem)/2.3)] @lg:auto-cols-[calc((100%-1.5rem)/3)] @4xl:auto-cols-[calc((100%-2.25rem)/4)] @min-[68rem]:auto-cols-[calc((100%-3rem)/5)] @min-[84rem]:auto-cols-[calc((100%-3.75rem)/6)] @min-[104rem]:auto-cols-[calc((100%-4.5rem)/7)] @min-[124rem]:auto-cols-[calc((100%-5.25rem)/8)]'

/**
 * Wider cards for dishes: the food has to look good, so fewer fit. On a phone one and a half; the dish of the day may
 * take two places.
 */
export const DISH_SHELF =
  'auto-cols-[62%] @lg:auto-cols-[calc((100%-1.5rem)/3)] @2xl:auto-cols-[calc((100%-2.25rem)/4)] @min-[68rem]:auto-cols-[calc((100%-3rem)/5)] @min-[84rem]:auto-cols-[calc((100%-3.75rem)/6)] @min-[104rem]:auto-cols-[calc((100%-4.5rem)/7)]'
