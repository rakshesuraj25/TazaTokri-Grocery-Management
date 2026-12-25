import { boughtTogetherHandler } from './boughtTogether'
import { quietRegularsHandler } from './quietRegulars'
import { staffCatalogHandler } from './staffCatalog'
import { trendingHandler } from './trending'
import { assistantHandlers } from './assistant'
import { shopRulesHandler, stockCountHandlers } from './stockCount'
import { passwordHelpHandler, shopContactHandler } from './shopContact'

/**
 * Optional MSW handlers enabled ONLY when `VITE_USE_MOCKS=true` (or in unit tests).
 * No silent fallbacks to demo data in normal operation.
 */
export const devHandlers = [
  staffCatalogHandler,
  boughtTogetherHandler,
  quietRegularsHandler,
  trendingHandler,
  shopContactHandler,
  passwordHelpHandler,
  shopRulesHandler,
  ...stockCountHandlers,
  ...assistantHandlers,
]
