/**
 * Builds src/data/sky.gen.json: where every star sits on the map.
 *
 * Shapes come from scripts/figures.json, the real constellation figures from
 * d3-celestial (BSD 3-Clause, Olaf Frohn). Each keeps its true shape; only its
 * place on the map is arranged, so that related constellations sit together.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { CONSTELLATIONS, DARK_STARS, GATES } from '../src/data/constellations'

type Fig = { name: string; nodes: { ra: number; dec: number; mag: number; bv: number; name: string; bayer: string }[]; edges: [number, number][] }
const figs: Record<string, Fig> = JSON.parse(readFileSync(new URL('./figures.json', import.meta.url), 'utf8'))
const rad = Math.PI / 180

const project = (f: Fig) => {
  let v = [0, 0, 0]
  for (const n of f.nodes) v = [v[0] + Math.cos(n.dec * rad) * Math.cos(n.ra * rad), v[1] + Math.cos(n.dec * rad) * Math.sin(n.ra * rad), v[2] + Math.sin(n.dec * rad)]
  const ra0 = Math.atan2(v[1], v[0])
  const dec0 = Math.atan2(v[2], Math.hypot(v[0], v[1]))
  const pts = f.nodes.map((n) => {
    const a = n.ra * rad - ra0
    const d = n.dec * rad
    const k = 2 / (1 + Math.sin(dec0) * Math.sin(d) + Math.cos(dec0) * Math.cos(d) * Math.cos(a))
    return { x: -k * Math.cos(d) * Math.sin(a), y: -k * (Math.cos(dec0) * Math.sin(d) - Math.sin(dec0) * Math.cos(d) * Math.cos(a)) }
  })
  const lo = (k: 'x' | 'y') => Math.min(...pts.map((p) => p[k]))
  const hi = (k: 'x' | 'y') => Math.max(...pts.map((p) => p[k]))
  const cx = (lo('x') + hi('x')) / 2
  const cy = (lo('y') + hi('y')) / 2
  const r = Math.max(...pts.map((p) => Math.hypot(p.x - cx, p.y - cy)))
  const size = 2.1 * Math.sqrt(f.nodes.length + 1)
  return { size, pts: pts.map((p) => ({ x: ((p.x - cx) / r) * size, y: ((p.y - cy) / r) * size })) }
}

// Anchors: gates walk outward along a spiral; constellations gather round them.
type Body = { id: string; x: number; y: number; r: number; from?: string; fixed?: boolean }
const bodies: Body[] = [{ id: 'gate.1', x: 0, y: 0, r: 2.5, fixed: true }]
const spiral = (k: number) => ({ x: Math.cos(k * 1.02 - 1.1) * (4 + k * 14.5), y: Math.sin(k * 1.02 - 1.1) * (4 + k * 12) })
GATES.forEach((g, i) => bodies.push({ id: `gate.${g.to - 1}`, ...spiral(i + 1.6), r: 2.6 }))
DARK_STARS.forEach((d, i) => {
  const a = (i / DARK_STARS.length) * Math.PI * 2 + 0.5
  bodies.push({ id: `dark.${d.id}`, x: Math.cos(a) * 150, y: Math.sin(a) * 130, r: 3, from: i ? undefined : undefined })
})
const proj = Object.fromEntries(CONSTELLATIONS.map((c) => [c.id, project(figs[c.id])]))
const at = (id: string) => bodies.find((b) => b.id === id)!
let k = 0
for (const c of CONSTELLATIONS) {
  const p = at(c.from)
  const a = k++ * 2.4
  const out = Math.hypot(p.x, p.y) || 1
  const push = c.dream ? 14 : 8
  bodies.push({ id: c.id, x: p.x + (p.x / out) * push * (c.dream ? 1 : 0.3) + Math.cos(a) * push, y: p.y + (p.y / out) * push * (c.dream ? 1 : 0.3) + Math.sin(a) * push, r: proj[c.id].size * 1.05 + 2.4, from: c.from })
}
for (let it = 0; it < 6000; it++) {
  for (const b of bodies) {
    if (!b.from) continue
    const p = at(b.from)
    const d = Math.hypot(b.x - p.x, b.y - p.y) || 1
    const want = b.r + p.r * (b.from.includes('.') ? 1 : 0.9)
    const f = ((d - want) / d) * 0.04
    b.x -= (b.x - p.x) * f
    b.y -= (b.y - p.y) * f
    if (!p.fixed) {
      p.x += (b.x - p.x) * f * 0.35
      p.y += (b.y - p.y) * f * 0.35
    }
  }
  const pull = 0.0006
  for (const b of bodies)
    if (!b.fixed) {
      b.x -= b.x * pull
      b.y -= b.y * pull
    }
  for (let i = 0; i < bodies.length; i++)
    for (let j = i + 1; j < bodies.length; j++) {
      const a = bodies[i]
      const b = bodies[j]
      const dx = b.x - a.x
      const dy = b.y - a.y
      const d = Math.hypot(dx, dy) || 0.01
      const o = a.r + b.r - d
      if (o <= 0) continue
      const f = (o / d) * 0.35
      if (!a.fixed) { a.x -= dx * f; a.y -= dy * f }
      if (!b.fixed) { b.x += dx * f; b.y += dy * f }
    }
}

const r2 = (v: number) => Math.round(v * 100) / 100
const out: Record<string, unknown> = {}
for (const c of CONSTELLATIONS) {
  const f = figs[c.id]
  const b = at(c.id)
  const p = at(c.from)
  const pts = proj[c.id].pts.map((q) => ({ x: q.x + b.x, y: q.y + b.y }))
  const adj = f.nodes.map((): number[] => [])
  for (const [x, y] of f.edges) { adj[x].push(y); adj[y].push(x) }
  const start = pts.map((q, i) => [Math.hypot(q.x - p.x, q.y - p.y), i]).sort((x, y) => x[0] - y[0])[0][1]
  const order = [start]
  for (let i = 0; i < order.length; i++) for (const n of adj[order[i]].sort((x, y) => f.nodes[x].mag - f.nodes[y].mag)) if (!order.includes(n)) order.push(n)
  if (order.length !== f.nodes.length) throw new Error(`${c.id} is not connected`)
  if (order.length !== c.fx.length) throw new Error(`${c.id} has ${order.length} stars but ${c.fx.length} effects`)
  const latin = f.name
  out[c.id] = {
    name: latin,
    x: r2(b.x), y: r2(b.y), r: r2(proj[c.id].size),
    stars: order.map((i) => ({ x: r2(pts[i].x), y: r2(pts[i].y), mag: f.nodes[i].mag, bv: f.nodes[i].bv, name: f.nodes[i].name || (f.nodes[i].bayer ? `${f.nodes[i].bayer} ${latin}` : 'Unnamed star') })),
    edges: f.edges.map(([x, y]) => [order.indexOf(x), order.indexOf(y)]),
  }
}
for (const b of bodies) if (b.id.includes('.')) out[b.id] = { x: r2(b.x), y: r2(b.y) }
writeFileSync(new URL('../src/data/sky.gen.json', import.meta.url), JSON.stringify(out))
const ranks = CONSTELLATIONS.flatMap((c) => c.fx).reduce((n, f) => n + +(f.match(/ x(\d)$/)?.[1] ?? 1), 0)
console.log(`${CONSTELLATIONS.length} constellations, ${CONSTELLATIONS.flatMap((c) => c.fx).length} stars, ${ranks} ranks`)
