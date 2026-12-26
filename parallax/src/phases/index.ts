import type { ComponentType } from 'preact'
import type { PhaseId } from '../core/types'
import type { SceneFactory } from '../scenes/scene'
import { courtScene } from './court/scene'
import { loopScene } from './loop/scene'
import { LoopPanel } from './loop/panel'
import { reactorScene } from './reactor/scene'
import { ReactorPanel } from './reactor/panel'
import { gatheringScene } from './gathering/scene'
import { GatheringPanel } from './gathering/panel'
import { sphereScene } from './sphere/scene'
import { SpherePanel } from './sphere/panel'
import { giantScene } from './giant/scene'
import { GiantPanel } from './giant/panel'
import { novaScene } from './nova/scene'
import { NovaPanel } from './nova/panel'
import { holeScene } from './hole/scene'
import { HolePanel } from './hole/panel'

export const FACTORIES: Record<PhaseId, SceneFactory> = {
  1: courtScene, 2: courtScene, 3: courtScene, 4: loopScene, 5: reactorScene,
  6: gatheringScene, 7: sphereScene, 8: giantScene, 9: novaScene, 10: holeScene,
}
export const PANELS: Partial<Record<PhaseId, ComponentType>> = {
  4: LoopPanel, 5: ReactorPanel, 6: GatheringPanel, 7: SpherePanel, 8: GiantPanel, 9: NovaPanel, 10: HolePanel,
}
