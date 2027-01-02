import { boughtTogetherHandler } from './boughtTogether'
import { quietRegularsHandler } from './quietRegulars'
import { staffCatalogHandler } from './staffCatalog'
import { dishPhotosHandler, trendingHandler } from './trending'
import { assistantHandlers } from './assistant'
import { settingChangesHandler, shopRulesHandler, stockCountHandlers } from './stockCount'
import { passwordHelpHandler, shopContactHandler, waitingNumberHandler } from './shopContact'

/**
 * Optional MSW handlers enabled ONLY when `VITE_USE_MOCKS=true` (or in unit tests).
 * No silent fallbacks to demo data in normal operation.
 */
export const devHandlers = [
  staffCatalogHandler,
  boughtTogetherHandler,
  quietRegularsHandler,
  trendingHandler,
  dishPhotosHandler,
  shopContactHandler,
  passwordHelpHandler,
  waitingNumberHandler,
  shopRulesHandler,
  settingChangesHandler,
  ...stockCountHandlers,
  ...assistantHandlers,
]
