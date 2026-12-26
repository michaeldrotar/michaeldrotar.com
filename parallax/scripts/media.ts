/**
 * Records the pictures on the front page, by playing the game.
 *   npm i --no-save playwright ffmpeg-static
 *   npm run build && npm start         in another terminal
 *   npm run media                      everything
 *   npm run media -- sphere phones     only these
 * Writes public/media. Uses the installed Chrome. Set PORT for another server.
 */
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// @ts-ignore Installed only when recording.
const { chromium } = await import('playwright')
// @ts-ignore
const ffmpeg: string = (await import('ffmpeg-static')).default
const OUT = fileURLToPath(new URL('../public/media/', import.meta.url))
const URL_ = `http://localhost:${process.env.PORT ?? 5291}/parallax/play`
mkdirSync(OUT, { recursive: true })

interface Clip { name: string; at: string; warm?: number; secs?: number; poster?: number; size?: [number, number]; pilot: string; setup?: string }
/** `pilot` runs in the page before every frame and says where the pointer is: {x, y, down}. */
const RALLY = `
  let best = null
  for (const b of s.sim.balls) if (b.du < 0) { const l = s.sim.land(b, -0.96); if (!best || l.t < best.t) best = l }
  return best ? { ...at(-0.6, best.v), down: false } : null`
const CLIPS: Clip[] = [
  { name: 'court', at: 'phase=2&at=0.45', pilot: RALLY },
  { name: 'rally', at: 'phase=3&at=0.8', warm: 14, pilot: RALLY },
  { name: 'loop', at: 'phase=4&at=0.7', warm: 6, pilot: `return { ...at(0.52 * Math.cos(t * 0.9), 0.3 * Math.sin(t * 1.8)), down: true }` },
  {
    name: 'reactor', at: 'phase=5&at=0.75', warm: 8,
    pilot: `const n = s.sim.loose.filter((l) => l.ball); if (!n[0]) return null; const a = n[0].a; return { ...at(Math.cos(a) * 0.7, Math.sin(a) * 0.7), down: false }`,
  },
  {
    name: 'gathering', at: 'phase=6&at=0.8', warm: 9, secs: 9,
    pilot: `
      const m = s.sim, r = 5.4 * 1.21 ** m.next.size
      if (!m.ready || t < (mem.next ?? 0)) { const p = mem.p; return p && { ...p, down: false } }
      let best = -1e9, a = 0
      for (let k = 0; k < 72; k++) { const q = (k / 72) * 6.283, h = m.sight(q, r), v = (h.hit?.size === m.next.size ? 200 : 0) - h.d; if (v > best) { best = v; a = q } }
      if (mem.a === undefined) mem.a = a
      const d = Math.atan2(Math.sin(a - mem.a), Math.cos(a - mem.a)); mem.a += Math.max(-0.09, Math.min(0.09, d))
      mem.p = at(Math.cos(mem.a) * 80, Math.sin(mem.a) * 80)
      if (Math.abs(d) < 0.02) { mem.next = t + 0.75; return { ...mem.p, down: true } }
      return { ...mem.p, down: false }`,
  },
  {
    name: 'sphere', at: 'phase=7&at=0.72', warm: 3, secs: 10,
    pilot: `
      const k = s.peek
      if (!k.ready || t < (mem.next ?? 0)) return mem.p && { ...mem.p, down: false }
      const i = k.board.pieces.findIndex((q) => q && 'o' in q && !q.fixed && q.want !== q.o)
      if (i < 0) return null
      mem.next = t + 0.42; mem.p = s.where(i)
      return { ...mem.p, down: true }`,
  },
  { name: 'giant', at: 'phase=8&at=0.6', warm: 8, secs: 10, pilot: `return { x: W / 2, y: H * 0.8, down: s.breath.drawing(s.breath.t - 0.15) }` },
  {
    name: 'nova', at: 'phase=9&at=0.35', warm: 3.6, secs: 12, poster: 0.35, setup: `px.game.s.phaseTau = 0; px.host.go(9, true)`,
    pilot: `
      if (t < 9) return null
      const u = (t - 9) % 1.6, n = Math.floor((t - 9) / 1.6), A = n * 2.4
      const f = Math.min(1, u / 1.3), k = 1 - f
      return { x: W / 2 + Math.cos(A) * (120 + 330 * k), y: H / 2 + Math.sin(A) * (70 + 210 * k) + Math.sin(f * 3) * 40, down: u < 1.3 }`,
  },
  {
    name: 'hole', at: 'phase=10&at=0.62', warm: 3, secs: 10,
    pilot: `
      const u = t % 1.7, n = Math.floor(t / 1.7), A = 2.6 + n * 2.1, dir = n % 2 ? -0.8 : 0.72
      const f = Math.min(1, u / 0.7)
      const U = (H - 24) / 9.4, x = W / 2 + Math.cos(A) * U * 2.4, y = H / 2 + Math.sin(A) * U * 2.4
      return { x: x + Math.cos(A + dir) * 1.4 * U * f, y: y + Math.sin(A + dir) * 1.4 * U * f, down: u > 0.04 && u < 0.85 }`,
  },
  {
    name: 'sky', at: 'phase=7&at=0.4', warm: 0.2, secs: 10, size: [1280, 720], poster: 0.8,
    setup: `px.app.sky = true; px.redraw(); await new Promise((r) => setTimeout(r, 400))`,
    pilot: `
      const m = px.host.overlay
      if (!m) return null
      if (!mem.list) {
        // Light one constellation a star at a time, starting where it begins.
        const g = px.game
        const con = 'Leo'
        mem.list = Object.keys(g.s.stars).filter((k) => k.startsWith(con + '.')).sort((a, b) => a.split('.')[1] - b.split('.')[1])
        mem.c = mem.list.length ? con : null
        for (const id of mem.list) delete g.s.stars[id]
        g.s.energy = 1e200; g.touch(); mem.i = 0
      }
      m.goal = null
      const e = Math.min(1, t / 10), k = e * e * (3 - 2 * e)
      const c = mem.at ?? (mem.at = px.sky(mem.c))
      m.z = 26 - 13 * k; m.x = c.x - 1 + 12 * k; m.y = c.y + 3 * (1 - k)
      if (t > 1 + mem.i * 0.33 && mem.i < 40) { mem.i++; const g = px.game; g.s.energy = 1e200; const id = g.affordable().filter((x) => x.startsWith(mem.c + '.') && !g.rank(x))[0]; if (id) g.buy(id) }
      return null`,
  },
]

const want = process.argv.slice(2)
const on = (n: string) => !want.length || want.includes(n)
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })

async function open(query: string, viewport: { width: number; height: number }, mobile = false) {
  const c = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile })
  const p = await c.newPage()
  await p.addInitScript('window.__name = (f) => f') // tsx names functions with a helper the page lacks
  p.on('pageerror', (e: Error) => console.log(query, e.message))
  await p.goto(`${URL_}?dev&${query}`)
  await p.addStyleTag({ content: '.dev,.toast,.line,.hint{display:none!important}' })
  await p.waitForFunction('window.px?.host?.scene')
  return p
}

async function record(c: Clip) {
  const [w, h] = c.size ?? [1280, 800]
  const p = await open(c.at, { width: w, height: h })
  await p.evaluate(async ({ setup, pilot }: { setup?: string; pilot: string }) => {
    const { px } = window as any
    const W = innerWidth
    const H = innerHeight
    const [gl, over] = [document.getElementById('view'), document.getElementById('over')] as HTMLCanvasElement[]
    const out = Object.assign(document.createElement('canvas'), { width: 960, height: Math.round((960 * H) / W) })
    const g = out.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    const Fn = Object.getPrototypeOf(async () => {}).constructor
    px.step(1 / 60)
    if (setup) await new Fn('px', setup)(px)
    const fly = new Function('px', 's', 't', 'mem', 'at', 'W', 'H', pilot)
    const mem = {}
    let t = 0
    let down = false
    let last = { x: W / 2, y: H / 2 }
    const send = (type: string) => gl.dispatchEvent(new PointerEvent(type, { clientX: last.x, clientY: last.y, pointerId: 1, pointerType: 'mouse', buttons: down ? 1 : 0, bubbles: true }))
    ;(window as any).shoot = (dt: number, keep: boolean) => {
      px.host.free = { left: 24, top: 24, right: W - 24, bottom: H - 24 }
      const to = fly(px, px.host.scene, t, mem, (x: number, y: number) => px.host.gfx.toScreen(x, y), W, H)
      if (to) {
        last = to
        send('pointermove')
        if (to.down !== down) {
          down = to.down
          send(down ? 'pointerdown' : 'pointerup')
        }
      }
      px.step(dt)
      t += dt
      if (!keep) return ''
      g.drawImage(gl, 0, 0, out.width, out.height)
      g.drawImage(over, 0, 0, out.width, out.height)
      return out.toDataURL('image/jpeg', 0.95)
    }
  }, { setup: c.setup, pilot: c.pilot })
  await p.evaluate((n: number) => { for (let i = 0; i < n; i++) (window as any).shoot(1 / 60, false) }, Math.round((c.warm ?? 4) * 60))
  const secs = c.secs ?? 8
  const run = (args: string[]) => spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', ...args], { stdio: ['pipe', 'inherit', 'inherit'] })
  const video = run(['-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${OUT}${c.name}.mp4`])
  const still = Math.round((c.poster ?? 0.6) * secs * 3) * 10
  for (let i = 0; i < secs * 30; i += 10) {
    const list: string[] = await p.evaluate(() => Array.from({ length: 10 }, () => ((window as any).shoot(1 / 60, false), (window as any).shoot(1 / 60, true))))
    list.forEach((d, k) => {
      const jpg = Buffer.from(d.split(',')[1], 'base64')
      video.stdin.write(jpg)
      if (i + k === still) run(['-q:v', '4', '-frames:v', '1', `${OUT}${c.name}.jpg`]).stdin.end(jpg)
    })
  }
  video.stdin.end()
  await new Promise((r) => video.on('close', r))
  await p.context().close()
  console.log(c.name)
}

async function phones() {
  const size = { width: 390, height: 844 }
  const list: [string, string, number][] = [
    ['phase=3&at=0.8', '', 9000],
    ['phase=5&at=0.5', `px.app.sky = true; px.redraw(); setTimeout(() => { const m = px.host.overlay; px.game.gain(px.game.rate() * 864e3); const id = px.game.affordable().at(-1).split('.'); m.select({ kind: 'star', con: id[0], i: +id[1] }) }, 800)`, 3500],
    ['phase=5&at=0.6', `px.app.view = 'panel'; px.redraw()`, 4000],
  ]
  for (const [i, [q, js, wait]] of list.entries()) {
    const p = await open(q, size, true)
    if (js) await p.evaluate(js)
    await p.waitForTimeout(wait)
    if (i === 0) await p.waitForFunction('px.host.scene.sim.balls.some((b) => Math.abs(b.u) < 0.4) && px.host.scene.sim.motes.length')
    await p.screenshot({ path: `${OUT}phone-${i + 1}.jpg`, quality: 80 })
    await p.context().close()
  }
  console.log('phones')
}

async function preview() {
  const p = await open('phase=7&at=0.8', { width: 1200, height: 630 })
  await p.addStyleTag({ content: `#ui,#over{display:none}.name{position:fixed;left:64px;bottom:48px;color:#fff;font:600 84px/1 'Fraunces Variable',serif;text-shadow:0 0 40px #000,0 0 90px #000}.name small{display:block;margin-top:14px;font:400 27px 'Outfit Variable',sans-serif}` })
  await p.evaluate(() => {
    const set = () => ((window as any).px.host.free = { left: 420, top: 10, right: 1190, bottom: 620 })
    setInterval(set, 16)
    document.body.insertAdjacentHTML('beforeend', '<div class="name">Parallax<small>An idle game that starts in the dark</small></div>')
  })
  await p.waitForTimeout(4000)
  await p.screenshot({ path: `${OUT}preview.jpg`, quality: 84 })
  await p.context().close()
  console.log('preview')
}

const jobs: (() => Promise<void>)[] = CLIPS.filter((c) => on(c.name)).map((c) => () => record(c))
if (on('phones')) jobs.push(phones)
if (on('preview')) jobs.push(preview)
await Promise.all(Array.from({ length: 3 }, async () => { for (let j; (j = jobs.shift()); ) await j() }))
await browser.close()
