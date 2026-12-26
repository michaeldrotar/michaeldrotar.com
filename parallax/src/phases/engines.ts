import type { Engine, PhaseId } from '../core/types'
import { giantEngine } from './giant/engine'
import { gatheringEngine } from './gathering/engine'
import { holeEngine } from './hole/engine'
import { loopEngine } from './loop/engine'
import { novaEngine } from './nova/engine'
import { reactorEngine } from './reactor/engine'
import { sphereEngine } from './sphere/engine'

/** What keeps running in each phase once the paddle plays itself. */
export const ENGINES: Partial<Record<PhaseId, Engine>> = {
  4: loopEngine,
  5: reactorEngine,
  6: gatheringEngine,
  7: sphereEngine,
  8: giantEngine,
  9: novaEngine,
  10: holeEngine,
}
