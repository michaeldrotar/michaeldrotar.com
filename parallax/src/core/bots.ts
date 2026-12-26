import { CONSTELLATIONS } from '../data/constellations'
import { SKY, type Game } from './game'

/**
 * Uses what later lives bring. `most` is how much of it the player bothers with:
 * prices assume a little, so that caring about it pays and ignoring it is no disaster.
 */
export function dreamBot(g: Game, most = 0.25) {
  const s = g.s
  if (!s.dark.length) return
  const big = [...g.finished].sort((a, b) => SKY[b].stars.length - SKY[a].stars.length)
  if (s.dark.includes('ascend')) for (const id of big) if (s.ascendant.length < Math.ceil(g.stat('ascend') * most) && !s.ascendant.includes(id)) g.toggleAscendant(id)
  if (s.dark.includes('companion') && !s.companion && s.phase > 5) g.setCompanion(5)
  if (s.dark.includes('filaments') && s.filaments.length < Math.floor(g.stat('filaments') * most)) {
    let best: [string, string] | null = null
    let far = 0
    for (const a of big) for (const b of big) {
      const d = Math.hypot(SKY[a].x - SKY[b].x, SKY[a].y - SKY[b].y)
      if (a < b && d > far && d < 60 && !g.filamentBlock(a, b)) {
        far = d
        best = [a, b]
      }
    }
    if (best) g.tie(...best)
  }
  if (s.dark.includes('far')) {
    // Across for a quarter of the time.
    const over = Math.floor(s.tau / 21600) % 4 === 3
    if (over !== s.crossed) {
      s.crossed = over
      g.touch()
    }
    if (s.shadow >= g.reflectCost() && s.reflected.length < 14 * most) {
      let best = ''
      let top = g.rate()
      for (const c of CONSTELLATIONS)
        if (c.phase === s.phase || c.dream) c.fx.forEach((_, i) => {
          const id = `${c.id}.${i}`
          if (!g.rank(id) || s.reflected.includes(id) || !g.reflectable(id)) return
          // See what it would do, then put it back.
          s.reflected.push(id)
          g.touch()
          if (g.rate() > top) {
            top = g.rate()
            best = id
          }
          s.reflected.pop()
          g.touch()
        })
      if (best) g.reflect(best)
    }
  }
}
