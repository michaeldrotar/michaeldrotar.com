import type { Gfx, RGB } from '../../gfx/gfx'
import { mix, scale, TAU } from '../../scenes/fx'
import type { Trait } from './sim'

/** From cold dust to white heat, one for each size. */
export const HUES: RGB[] = [
  [0.27, 0.25, 0.46],
  [0.42, 0.22, 0.34],
  [0.5, 0.17, 0.09],
  [0.85, 0.12, 0.05],
  [1.15, 0.27, 0.04],
  [1.25, 0.5, 0.06],
  [1.3, 0.78, 0.14],
  [1.3, 0.72, 0.34],
  [1.1, 0.9, 0.62],
  [0.62, 0.85, 1.35],
  [1.5, 1.5, 1.6],
]
const COOL: RGB = [0.55, 0.85, 1.3]
const WARM: RGB = [1.4, 0.85, 0.3]
const hash = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

export interface Drawn { x: number; y: number; r: number; size: number; trait?: Trait; flash?: number; seed?: number; a?: number }

/**
 * One orb, lit from the core. Every size has its own surface, so that it can be
 * told from the next by more than its colour.
 */
export function orb(g: Gfx, o: Drawn, t: number, rot = 0) {
  const { x, y, r, size } = o
  const a = o.a ?? 1
  const seed = o.seed ?? 0
  const f = o.flash ?? 0
  const c = f > 0 ? mix(HUES[size], [1.9, 1.6, 1.3], f * 0.5) : HUES[size]
  const d = Math.hypot(x, y) || 1
  // Towards the core, where the light is.
  const lx = -x / d
  const ly = -y / d
  const heat = size / 9
  g.disc(x, y, r, scale(c, 0.12), a, r * (0.35 + heat * 0.45 + f), 0.6 + heat * 2.6 + f * 3, 1)
  for (let i = 0; i < 4; i++) {
    const k = 0.93 - i * 0.2
    const off = r * (1 - k) * 0.62
    g.disc(x + lx * off, y + ly * off, r * k, c, a * (size > 6 ? 0.07 + i * 0.022 : 0.14), r * 0.1, 0.6)
  }
  const th = seed * 2.4 + rot
  surface(g, x, y, r, size, c, a, th, seed, t)
  // The lit edge and the dark one.
  const la = Math.atan2(ly, lx)
  g.arc(x, y, r * 0.95, r * 0.035 + 0.1, la - 1.1, 2.2, scale(c, 1.5), a * 0.5, r * 0.14, 0.5)
  g.arc(x, y, r * 0.97, r * 0.02 + 0.08, la + Math.PI - 1.4, 2.8, c, a * 0.22)
  if (o.trait === 'warm') {
    const p = 0.6 + 0.4 * Math.sin(t * 3 + seed)
    g.ring(x, y, r * 1.08, 0.35, WARM, a * p, r * 0.7, 0.9)
  }
  if (o.trait === 'wild')
    for (let i = 0; i < 3; i++) {
      const q = t * 1.6 + (i * TAU) / 3
      g.arc(x, y, r * 1.12, 0.45, q, 1.1, COOL, a, r * 0.8, 0.9)
      g.disc(x + Math.cos(q + 1.1) * r * 1.12, y + Math.sin(q + 1.1) * r * 1.12, 0.8, [1, 1.2, 1.6], a, 3, 0.8)
    }
}

function surface(g: Gfx, x: number, y: number, r: number, size: number, c: RGB, a: number, th: number, seed: number, t: number) {
  const px = (ang: number, k: number) => x + Math.cos(ang) * r * k
  const py = (ang: number, k: number) => y + Math.sin(ang) * r * k
  const hot = scale(c, 1.5)
  const dark = scale(c, 0.1)
  switch (size) {
    case 0: // a loose clump
      for (let i = 0; i < 6; i++) g.disc(px(th + i * 2.4, 0.25 + 0.1 * i), py(th + i * 2.4, 0.25 + 0.1 * i), r * (0.13 + 0.09 * hash(seed + i)), [0.55, 0.52, 0.8], a * 0.45, r * 0.25, 0.4)
      break
    case 1: // cratered
      for (let i = 0; i < 4; i++) {
        const q = th + i * 1.9
        const k = 0.28 + 0.13 * i
        g.disc(px(q, k), py(q, k), r * (0.27 - i * 0.035), dark, a * 0.75, 0, 0, 1)
        g.arc(px(q, k), py(q, k), r * (0.27 - i * 0.035), r * 0.03, th, 2.6, hot, a * 0.55)
      }
      break
    case 2: // layered rust
      for (let i = -2; i <= 2; i++) {
        const w = Math.sqrt(1 - (i * 0.34) ** 2) * 0.82
        const ox = -Math.sin(th) * i * 0.34 * r
        const oy = Math.cos(th) * i * 0.34 * r
        g.line(x + ox - Math.cos(th) * w * r, y + oy - Math.sin(th) * w * r, x + ox + Math.cos(th) * w * r, y + oy + Math.sin(th) * w * r, r * (i % 2 ? 0.045 : 0.085), i % 2 ? hot : [0.95, 0.36, 0.14], a * 0.45)
      }
      break
    case 3: // cooling crust, split by glowing cracks
      for (let i = 0; i < 5; i++) {
        const q = th + (i * TAU) / 5
        const m = q + 0.35 * (hash(seed + i) - 0.5)
        g.line(px(q, 0.12), py(q, 0.12), px(m + 0.25, 0.5), py(m + 0.25, 0.5), r * 0.035, [2.2, 0.55, 0.12], a * 0.8, r * 0.16, 0.5)
        g.line(px(m + 0.25, 0.5), py(m + 0.25, 0.5), px(m, 0.9), py(m, 0.9), r * 0.03, [1.9, 0.4, 0.08], a * 0.7, r * 0.12, 0.5)
      }
      break
    case 4: // molten plates
      g.poly(x, y, r * 0.42, 6, th, dark, a * 0.6, 0, 0, 0, 0.8)
      for (let i = 0; i < 6; i++) {
        const q = th + (i * TAU) / 6
        g.disc(px(q + 0.52, 0.68), py(q + 0.52, 0.68), r * 0.2, dark, a * 0.6, 0, 0, 0.8)
        g.line(px(q, 0.42), py(q, 0.42), px(q, 0.9), py(q, 0.9), r * 0.03, [2.2, 0.8, 0.15], a * 0.75, r * 0.1, 0.5)
      }
      g.poly(x, y, r * 0.44, 6, th, [2.2, 0.8, 0.15], a * 0.8, r * 0.025, r * 0.1, 0.5)
      break
    case 5: // a storm winding inwards
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 11; i++) {
          const q = th + t * 0.25 + (j * TAU) / 3 + i * 0.3
          const k = 0.88 - i * 0.074
          g.line(px(q, k), py(q, k), px(q + 0.3, k - 0.074), py(q + 0.3, k - 0.074), r * (0.02 + 0.05 * Math.sin((i + 1) * 0.27)), j ? [0.55, 0.12, 0.01] : [2, 1.15, 0.25], a * 0.55, 0, 0, j ? 0.55 : 0)
        }
      g.disc(x, y, r * 0.11, [2.2, 1.6, 0.6], a, r * 0.2, 0.7)
      break
    case 6: // belts of gas, with one eye
      for (let i = -3; i <= 3; i++) {
        const w = Math.sqrt(Math.max(0, 1 - (i * 0.25) ** 2)) * 0.86
        const s = Math.sin(t * 0.4 + i * 2 + seed) * 0.05
        const ox = -Math.sin(th) * i * 0.25 * r
        const oy = Math.cos(th) * i * 0.25 * r
        const e = i & 1 ? 0.075 : 0.05
        g.line(x + ox - Math.cos(th) * (w - s) * r, y + oy - Math.sin(th) * (w - s) * r, x + ox + Math.cos(th) * (w + s) * r, y + oy + Math.sin(th) * (w + s) * r, r * e, i & 1 ? [0.55, 0.2, 0.03] : [1.9, 1.35, 0.5], a * 0.42, 0, 0, i & 1 ? 0.6 : 0)
      }
      g.disc(px(th + 0.9, 0.42), py(th + 0.9, 0.42), r * 0.16, [0.7, 0.16, 0.04], a, 0, 0, 1)
      g.ring(px(th + 0.9, 0.42), py(th + 0.9, 0.42), r * 0.17, r * 0.02, [2, 1.5, 0.7], a * 0.7)
      break
    case 7: // boiling grains
      for (let i = 0; i < 19; i++) {
        const k = Math.sqrt((i + 0.4) / 19) * 0.88
        const q = th + i * 2.39996
        const b = 0.5 + 0.5 * Math.sin(t * 1.1 + i * 1.7 + seed)
        g.disc(px(q, k), py(q, k), r * 0.115, [1.7, 0.95, 0.42], a * (0.12 + 0.5 * b), r * 0.05, 0.4)
      }
      break
    case 8: // rings of light around a bright heart
      for (let i = 0; i < 4; i++) g.ring(x, y, r * (0.28 + i * 0.19 + 0.02 * Math.sin(t * 1.3 + i * 1.6)), r * 0.022, [1.7, 1.3, 0.75], a * (0.7 - i * 0.13), r * 0.06, 0.35)
      for (let i = 0; i < 8; i++) {
        const q = th + (i * TAU) / 8
        g.line(px(q, 0.32), py(q, 0.32), px(q, 0.92), py(q, 0.92), r * 0.014, [1.7, 1.3, 0.7], a * 0.4)
      }
      g.disc(x, y, r * 0.15, [2.2, 1.9, 1.4], a, r * 0.4, 0.5)
      break
    default: // nearly a star
      for (let i = 0; i < 12; i++) {
        const q = th + t * 0.08 + (i * TAU) / 12
        const k = (i % 2 ? 1.18 : 1.36) + 0.05 * Math.sin(t * 2 + i * 2.1)
        g.line(px(q, 0.95), py(q, 0.95), px(q, k), py(q, k), r * 0.02, [0.9, 1.1, 1.6], a * 0.5, r * 0.12, 0.6)
      }
      for (let i = 0; i < 13; i++) {
        const q = th - t * 0.12 + i * 2.39996
        const k = Math.sqrt((i + 0.5) / 13) * 0.82
        g.disc(px(q, k), py(q, k), r * 0.13, [0.7, 1, 1.7], a * (0.2 + 0.18 * Math.sin(t * 1.7 + i)), r * 0.12, 0.4)
      }
      g.disc(x, y, r * 0.2, [2, 2.2, 2.6], a, r * 0.55, 0.4)
  }
}

/**
 * The disc of dust around the core, and the core itself. It turns faster
 * further in; two samples half a cycle apart hide the winding.
 * uP[0]: time, age of the phase 0..1, core radius, pulse. uP[1]: strain, heat, falling, motion.
 */
export const DISC = `
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float cloud(vec2 p, float r, float k){
  float w = 1.5 / pow(r + .3, 1.3);
  vec2 q = rot((k - .5) * w + 1.9*log(r + .12)) * p;
  float n = fbm(q*2.6 + 7.);
  return fbm(q*vec2(4.2, 4.2) + n*1.9);
}
void main(){
  float T = uP[0].x, age = uP[0].y, R = uP[0].z, pulse = uP[0].w;
  vec2 w = world(); float d = length(w); vec2 p = w / 100.; float r = d / 100.;
  float cyc = T * .035;
  float k0 = fract(cyc), k1 = fract(cyc + .5);
  float b = abs(k0*2. - 1.);
  vec2 off = vec2(floor(cyc)*3.7, 0.), off1 = vec2(floor(cyc + .5)*3.7 + 11., 0.);
  float n = mix(cloud(p, r, k0), cloud(p, r, k1), b);
  float dens = smoothstep(.3, .78, n);
  // A wide disc, thinned where the orbs are so that they stay clear.
  float wide = exp(-pow(max(r - .95, 0.) / (.85 + .5*age), 2.)) * smoothstep(.0, .35, r);
  float room = mix(.42, 1., smoothstep(.72, 1.12, r));
  float heat = clamp(age*(.45 + 1.1*exp(-r*1.1)) + uP[1].y + .5*exp(-r*2.6) + .3*uP[1].z, 0., 1.6);
  vec3 cold = vec3(.055, .045, .13), mid = vec3(.23, .03, .026), hot = vec3(1.0, .17, .02);
  vec3 c = mix(cold, mid, smoothstep(.1, .65, heat));
  c = mix(c, hot, smoothstep(.6, 1.35, heat) * (.35 + .65*dens));
  float fine = noise(rot(1.9*log(r + .12) - T*.05/(r + .4)) * p * 26.);
  float fury = age*age*exp(-r*1.5);
  float lum = (.05 + 2.*dens*dens*dens*(.55 + .9*fine)) * (.5 + .5*age) + fury*(.25 + 2.2*dens*(.5 + fine));
  vec3 col = c * lum * wide * room;
  // Dark lanes and a warm inner haze.
  float lane = smoothstep(.52, .40, abs(fract(1.4*log(r+.1)*1. + atan(p.y,p.x)/6.2832*2. - T*.012 + n*.8) - .5)*2.);
  col *= 1. - .45*lane*smoothstep(.5, 1., r);
  col += vec3(.75, .13, .03) * exp(-max(d - R, 0.) / (9. + 16.*age + 14.*pulse)) * (.10 + .35*age + .8*pulse);
  col += mix(vec3(.25,.12,.3), vec3(1.,.3,.08), age) * exp(-pow((r - 1.0)/.012, 2.)) * .05;
  // Far stars, hidden by the disc.
  vec2 s = vec2(uv.x*uRes.x, (1.-uv.y)*uRes.y);
  col += vec3(.75,.85,1.) * .5 * (dust(s/26., .10) + .8*dust(s/15. + 40., .05)) * clamp(1.25 - 3.*lum*wide, .06, 1.) * smoothstep(.9, 1.5, r);
  // The core: dark crust over fire, less crust as it ages.
  float e = d / R;
  if (e < 1.12) {
    float z = sqrt(max(0., 1. - e*e));
    vec2 q = rot(T*.09) * w / R; q *= 1. + .35*(1. - z);
    float m = fbm(q*2.3 + fbm(q*3.1 + T*.05)*1.6 - T*.03);
    float fire = smoothstep(.62 - .34*age - .2*pulse, .80 - .22*age, m);
    vec3 crust = mix(vec3(.05,.022,.04), vec3(.34,.05,.02), age);
    vec3 star = mix(crust, mix(vec3(1.1,.22,.05), vec3(1.9,.62,.14), age*.7 + pulse), fire);
    star *= .35 + .75*z; star += vec3(1.3,.35,.08) * pow(1. - z, 3.) * (.25 + .6*age + pulse);
    col = mix(star, col, smoothstep(.97, 1.03, e));
  }
  o = vec4(col, 1.);
}`
