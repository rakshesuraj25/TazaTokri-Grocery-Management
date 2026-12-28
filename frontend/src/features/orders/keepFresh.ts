/** How to keep vegetables good at home. The first way that knows the vegetable counts. */
const WAYS = [
  [
    'LEAFY',
    /leaves|coriander|spinach|fenugreek|mint|amaranth|spring onion|green garlic|gongura|bathua|purslane|lettuce/i,
  ],
  ['TOPS', /carrot|radish|beet|turnip|kohlrabi/i],
  ['DRY_AND_DARK', /onion|potato|garlic|colocasia|coconut/i],
  ['OUTSIDE', /tomato|raw banana|raw mango/i],
  [
    'SOON',
    /peas|pea pods|corn|mushroom|chickpeas|double beans|groundnut|broccoli|banana flower|sprout/i,
  ],
  ['CUT_PIECE', /pumpkin|yam|ash gourd|jackfruit|papaya/i],
  ['CLOSED_BOX', /lemon|ginger|turmeric|amla|chilli/i],
] as const

export type KeepFreshWay = (typeof WAYS)[number][0] | 'FRIDGE'

/** The ways that fit these vegetables (by English name), each with the vegetables it is for. */
export function keepFresh(names: string[]): { way: KeepFreshWay; names: string[] }[] {
  const groups = new Map<KeepFreshWay, string[]>()
  for (const name of new Set(names)) {
    const way = WAYS.find(([, words]) => words.test(name))?.[0] ?? 'FRIDGE'
    groups.set(way, [...(groups.get(way) ?? []), name])
  }
  return [...groups].map(([way, list]) => ({ way, names: list }))
}
