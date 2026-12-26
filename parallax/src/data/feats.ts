/**
 * Goals for playing by hand. Each one reached adds to all energy, but only for
 * as long as its phase lasts, so nobody carries a gap into the next.
 */
export interface Feat { id: string; phase: number; text: string; goal: number }

/** What each feat adds to all energy in its phase. */
export const FEAT = 0.1

/** Several goals for one count. The count is kept as `feat.<key>`, and starts again with each life. */
const f = (phase: number, key: string, text: (n: number) => string, ...goals: number[]): Feat[] => goals.map((goal) => ({ id: `feat.${key}`, phase, text: text(goal), goal }))

export const FEATS: Feat[] = [
  ...f(4, 'sparks', (n) => `Catch ${n} sparks`, 100, 1000, 5000),
  ...f(4, 'sparkRow', (n) => `Catch ${n} sparks in a row`, 25, 100),
  ...f(5, 'catches', (n) => `Catch ${n} balls with your shield`, 25, 250, 1200),
  ...f(5, 'catchRow', (n) => `Catch ${n} balls without a miss`, 15, 60),
  ...f(6, 'merges', (n) => `Merge orbs ${n} times`, 50, 400, 2000),
  ...f(6, 'mergeRow', (n) => `Set off a chain of ${n} merges`, 4, 8),
  ...f(7, 'boards', (n) => `Light every flower on ${n} boards`, 3, 15, 60),
  ...f(7, 'boardRow', (n) => `Light ${n} boards without skipping`, 5, 12),
  ...f(8, 'embers', (n) => `Touch ${n} embers`, 100, 750, 3500),
  ...f(8, 'breaths', (n) => `Take ${n} whole breaths in a row`, 5, 20),
  ...f(9, 'births', (n) => `Form ${n} stars`, 10, 100, 500),
  ...f(9, 'cluster', (n) => `Form a cluster of ${n} stars`, 3, 6),
  ...f(10, 'lights', (n) => `Gather ${n} lights`, 25, 200, 1000),
  ...f(10, 'throwLights', (n) => `Gather ${n} lights with one throw`, 4, 10),
]
