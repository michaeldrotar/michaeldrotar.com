const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// Videos load and play only while they can be seen.
const watch = new IntersectionObserver(
  (list) => {
    for (const { target, isIntersecting } of list) {
      const v = target as HTMLVideoElement
      if (isIntersecting) {
        if (!v.src) v.src = import.meta.env.BASE_URL.replace(/\/$/, '') + v.dataset.src!
        if (still) v.controls = true
        else v.play().catch(() => (v.controls = true))
      } else v.pause()
    }
  },
  { rootMargin: '120px' },
)
document.querySelectorAll('video').forEach((v) => watch.observe(v))

// The first minute of the game, behind the title: a ball out of the dark, and slightly more to see each time.
const c = document.getElementById('court') as HTMLCanvasElement
const g = c.getContext('2d')!
let w = 0
let h = 0
let seen = 0.12
const ball = { x: 0.8, y: 0.3, vx: -0.13, vy: 0.02 }
const trail: { x: number; y: number }[] = []
let left = 0.4
let right = 0.4
let flash = 0
const size = () => {
  const d = Math.min(devicePixelRatio, 2)
  w = c.clientWidth
  h = c.clientHeight
  c.width = w * d
  c.height = h * d
  g.setTransform(d, 0, 0, d, 0, 0)
}
addEventListener('resize', size)
size()

const glow = (x: number, y: number, r: number, color: string, a: number) => {
  const f = g.createRadialGradient(x, y, 0, x, y, r)
  f.addColorStop(0, color)
  f.addColorStop(1, 'transparent')
  g.globalAlpha = a
  g.fillStyle = f
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
const bar = (x: number, y: number, len: number, color: string, a: number) => {
  g.globalAlpha = a
  g.shadowColor = color
  g.shadowBlur = 34
  g.fillStyle = color
  g.beginPath()
  g.roundRect(x - 5, y - len / 2, 10, len, 5)
  g.fill()
  g.shadowBlur = 0
}
let last = 0
function frame(now: number) {
  const dt = still ? 0 : Math.min(0.05, (now - last) / 1000 || 0)
  last = now
  const L = 0.06
  const R = 0.94
  ball.x += ball.vx * dt * (1 + seen)
  ball.y += ball.vy * dt * (1 + seen)
  if (ball.y < 0.1 || ball.y > 0.56) ball.vy = Math.abs(ball.vy) * (ball.y < 0.1 ? 1 : -1)
  if (ball.x < L + 0.008 && ball.vx < 0) {
    ball.vx = 0.13
    ball.vy = (Math.random() - 0.5) * 0.12
    seen = Math.min(1, seen + 0.22)
    flash = 1
  }
  if (ball.x > R - 0.008 && ball.vx > 0) {
    ball.vx = -0.13
    ball.vy = (Math.random() - 0.5) * 0.12
  }
  const aim = (p: number, on: boolean) => p + ((on ? ball.y : 0.33) - p) * (1 - Math.exp(-dt * 2.4))
  left = aim(left, ball.vx < 0)
  right = aim(right, ball.vx > 0)
  flash *= Math.exp(-dt * 2)
  trail.push({ x: ball.x, y: ball.y })
  if (trail.length > 46) trail.shift()

  g.globalAlpha = 1
  g.fillStyle = '#000'
  g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'lighter'
  glow(L * w, left * h, w * 0.35 * (0.3 + seen), 'rgba(46,82,170,.55)', 0.2 + 0.4 * seen + flash * 0.3)
  glow(R * w, right * h, w * 0.3, 'rgba(170,104,36,.5)', Math.max(0, seen - 0.55) * 1.4)
  const lit = (x: number) => Math.max(0, Math.min(1, seen * 2.2 - x * 1.4)) * 0.5 + Math.max(0, 1 - Math.abs(x - ball.x) / 0.14) * 0.35
  for (let i = 0; i < 60; i++) {
    const x = L + ((R - L) * i) / 60
    g.globalAlpha = lit(x)
    g.fillStyle = '#6c86d8'
    g.fillRect(x * w, h * 0.075, (w * (R - L)) / 60 + 0.5, 2)
    g.fillRect(x * w, h * 0.585, (w * (R - L)) / 60 + 0.5, 2)
  }
  g.globalAlpha = lit(0.5) * 0.8
  for (let i = 0; i < 11; i++) g.fillRect(w / 2 - 1, h * (0.1 + i * 0.043), 2, h * 0.022)
  trail.forEach((p, i) => {
    g.globalAlpha = (i / trail.length) ** 2 * 0.35
    g.fillStyle = '#cfdcff'
    g.beginPath()
    g.arc(p.x * w, p.y * h, 7 * (i / trail.length), 0, 7)
    g.fill()
  })
  glow(ball.x * w, ball.y * h, 90, 'rgba(190,210,255,.8)', 0.6)
  g.globalAlpha = 1
  g.fillStyle = '#fff'
  g.beginPath()
  g.arc(ball.x * w, ball.y * h, 7.5, 0, 7)
  g.fill()
  const len = Math.max(70, h * 0.115)
  bar(L * w, left * h, len, '#8fb9ff', 0.3 + 0.7 * seen + flash)
  bar(R * w, right * h, len, '#ffc36f', Math.max(0, seen - 0.6) * 2.5)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  if (!still && scrollY < h) requestAnimationFrame(frame)
  else if (!still) idle = true
}
let idle = false
addEventListener('scroll', () => {
  if (idle && scrollY < h) {
    idle = false
    requestAnimationFrame(frame)
  }
}, { passive: true })
if (still) seen = 0.9
requestAnimationFrame(frame)
