import { mergeConfig } from 'vitest/config'
import base from './vitest.config'
export default mergeConfig(base, { envDir: 'C:/Users/raksh/AppData/Local/Temp/claude/s/618867685708/scratchpad/emptyenv', test: { testTimeout: 20000, maxWorkers: 6, minWorkers: 1 } })
