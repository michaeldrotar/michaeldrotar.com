import type { Gfx } from '../../gfx/gfx'
import { ELEMENTS } from './engine'
import type { Box, GasSim } from './sim'

/**
 * Paints the simulated gas. Every particle leaves its colour in a texture that
 * is itself carried by the flow, so strokes draw out into silk instead of dots;
 * a last pass lights it, folds dust through it and lays it over the sky.
 */
const QUAD = `#version 300 es
in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`

const NOISE = `
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`

/** Carry last frame's colour along the flow and let a little of it go. */
const CARRY = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D dye, vel; uniform vec4 was, box; uniform vec4 k; uniform vec2 grid;
${NOISE}
void main(){
  vec2 w = mix(box.xy, box.zw, uv);
  vec2 v = texture(vel, (uv * (grid - 1.) + .5) / grid).xy;
  vec2 s = (w - v * k.x - was.xy) / (was.zw - was.xy);
  // A sharper filter than bilinear, or slow gas would blur away.
  vec2 res = vec2(textureSize(dye, 0)), px = s * res - .5, i = floor(px), f = px - i;
  vec2 w0=f*(-.5+f*(1.-.5*f)), w1=1.+f*f*(-2.5+1.5*f), w2=f*(.5+f*(2.-1.5*f)), w3=f*f*(-.5+.5*f);
  vec2 w12=w1+w2, a=(i-.5)/res, b=(i+.5+w2/w12)/res, c=(i+2.5)/res;
  vec4 d = texture(dye,vec2(b.x,a.y))*w12.x*w0.y + texture(dye,vec2(a.x,b.y))*w0.x*w12.y + texture(dye,b)*w12.x*w12.y + texture(dye,vec2(c.x,b.y))*w3.x*w12.y + texture(dye,vec2(b.x,c.y))*w12.x*w3.y;
  float n = noise(w * 2.6 + k.z * .21) + noise(w * 6.1 - k.z * .17) - 1.06;
  float inside = step(0., s.x) * step(s.x, 1.) * step(0., s.y) * step(s.y, 1.);
  o = max(d, 0.) * k.y * (1. + n * k.w) * inside;
}`

const DROP_VS = `#version 300 es
in vec4 a; uniform vec4 box; uniform vec2 k; out vec4 c;
void main(){
  vec2 u = (a.xy - box.xy) / (box.zw - box.xy);
  gl_Position = vec4(u * 2. - 1., 0., 1.); gl_PointSize = k.x * (.75 + .5 * fract(a.w * 7.3));
  c = vec4(a.z < .5, a.z > .5 && a.z < 1.5, a.z > 1.5 && a.z < 2.5, a.z > 2.5) * a.w * k.y;
}`
const DROP = `#version 300 es
precision highp float; in vec4 c; out vec4 o;
void main(){ vec2 p = gl_PointCoord * 2. - 1.; float d = dot(p, p); if (d > 1.) discard; float f = 1. - d; o = c * f * f; }`

const col = (i: number) => `vec3(${ELEMENTS[i].color.map((v) => v.toFixed(3)).join(',')})`
const LIGHT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D dye, lit; uniform vec4 cam, res, box, k, shock; uniform vec2 grid;
${NOISE}
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
float dust(vec2 p, float dens){ vec2 i=floor(p), f=fract(p)-.5; float r=hash(i); if(r>dens) return 0.; vec2 c=(vec2(hash(i+3.1),hash(i+7.7))-.5)*.7; float d=length(f-c); return smoothstep(.1,0.,d)*(.65+.35*sin(k.y*(.4+r*9.)+r*600.))*(.25+.75*hash(i+1.7)); }
/** Noise that runs along the radius and closes on itself around the circle. */
float spoke(vec2 dir, float k, float z){ return noise(dir * k + 50. + z * vec2(.8, -.6)); }
void main(){
  vec2 pix = vec2(uv.x, 1. - uv.y) * res.xy;
  vec2 w = (pix - res.zw) / cam.z + cam.xy;
  float age = k.x, t = k.y, r = length(w);
  vec2 dir = w / max(r, .001);
  vec2 warp = vec2(noise(w * .9 + t * .02), noise(w * .9 + 31. - t * .017)) - .5;
  vec2 g = (w + warp * .55 - box.xy) / (box.zw - box.xy);
  vec2 edge = smoothstep(vec2(0.), vec2(.09), g) * smoothstep(vec2(0.), vec2(.09), 1. - g);
  float in_ = edge.x * edge.y;
  vec4 d = texture(dye, clamp(g, 0., 1.)) * in_;
  float T = dot(d, vec4(1.));
  // Fine folds, stretched by whatever the gas is doing here.
  float f = fbm(w * 1.25 + warp * 1.6 + vec2(d.x - d.y, d.z - d.w) * .22 + t * .008);
  float lane = fbm(w * .52 + 9. + warp * 1.2 - t * .005 + T * .05);
  // Close to the explosion everything still streams away from the centre.
  float young = smoothstep(.34, 0., age);
  if (young > 0.) {
    float fibre = spoke(dir, 14. + warp.x * 2., r * .55 - t * .22) * .6 + spoke(dir, 37. + warp.y * 3., r * .9 - t * .35) * .4;
    f = mix(f, fibre * 1.05, young * .62 * smoothstep(.6, 2.4, r));
  }
  d *= .16 + 3.1 * f * f;
  float S = dot(d, vec4(1.));
  vec3 c = d.x * ${col(0)} + d.y * ${col(1)} + d.z * ${col(2)} + d.w * ${col(3)};
  float mixd = 1. - dot(d * d, vec4(1.)) / max(S * S, 1e-4);
  c = c / (1. + .6 * S);
  // Dense gas glows hotter, and most where two elements meet.
  c *= .2 + .62 * smoothstep(.2, 2.4, S);
  c += c * smoothstep(1.8, 7., S) * 1.1;
  c += vec3(1., .82, .78) * mixd * smoothstep(1., 4., S) * .07;
  // Edges that face the centre catch its light.
  vec2 in2 = -w / max(r, .6) * .32 / (box.zw - box.xy);
  float Ti = dot(texture(dye, clamp(g + in2, 0., 1.)), vec4(1.)) * in_;
  float rim = clamp((T - Ti) * .75, 0., 1.) * exp(-r * .07);
  c += rim * mix(vec3(.95, .75, 1.), vec3(1., .5, .4), age) * .2 * (.4 + f) * (1.15 - .75 * age);
  float dark = smoothstep(.47, .72, lane) * smoothstep(.1, 1.2, T);
  c *= 1. - .72 * dark;
  // Cooling: the colours sink towards embers and ash.
  c = mix(c, dot(c, vec3(.35, .4, .25)) * vec3(1.05, .62, .72), .34 * age * (1. - smoothstep(1.5, 4., S)));
  c *= k.z;
  vec3 L = texture(lit, (clamp((w - box.xy) / (box.zw - box.xy), 0., 1.) * (grid - 1.) + .5) / grid).rgb * in_;
  c += L * (.05 + .55 * S / (1. + .4 * S)) * (.35 + 1.1 * f) * (1. - .5 * dark);
  // Bright gas keeps its colour instead of burning out.
  float top = max(c.r, max(c.g, c.b));
  c *= 1.25 / (1.25 + top * .8);
  // The shell of the explosion: a torn bright ring, already ahead of the gas.
  if (shock.z > .001) {
    float R = shock.x * (1. + .06 * (spoke(dir, 3., t * .1) - .5) + .05 * (spoke(dir, 11., t * .13) - .5));
    float q = (r - R) / shock.y;
    float s = exp(-q * q * (q > 0. ? 9. : 1.)) * (.35 + 1.3 * f * spoke(dir, 23., r * 1.4 - t * .2) * 1.6);
    c += mix(vec3(.55, .75, 1.35), vec3(1.2, .45, .55), clamp(-q * .8, 0., 1.)) * s * shock.z;
  }
  // The sky behind, through whatever is thin.
  vec3 sky = mix(vec3(.05, .012, .075), vec3(.012, .012, .035), age) * pow(lane * 1.3, 2.2) * 1.2;
  sky += vec3(.8, .86, 1.) * (dust(pix / 26., .1) + .7 * dust(pix / 15. + 40., .06)) * .5;
  c += sky * exp(-S * 1.1);
  // Nothing comes back out of the middle, in the end.
  c *= mix(1., smoothstep(k.w, k.w * 3.4, r), step(.001, k.w));
  o = vec4(c, 1.);
}`

/** Room for gas that belongs to no particle. */
const EXTRA = 160

interface Tex { tex: WebGLTexture; fb: WebGLFramebuffer | null; w: number; h: number }

export class GasPaint {
  private gl: WebGL2RenderingContext
  private progs: Record<'carry' | 'drop' | 'light', WebGLProgram>
  private at = new Map<string, WebGLUniformLocation | null>()
  private quad: WebGLVertexArrayObject
  private quadBuf: WebGLBuffer
  private dots: WebGLVertexArrayObject
  private dotBuf: WebGLBuffer
  private dotData: Float32Array<ArrayBuffer>
  private dye: Tex[] = []
  private vel: Tex | null = null
  private lit: Tex | null = null
  private field = new Float32Array(0)
  /** RGB light on the gas, on the simulation's grid. */
  light = new Float32Array(0)
  private was: Box | null = null

  constructor(private g: Gfx, n: number) {
    const gl = (this.gl = g.gl)
    this.progs = { carry: this.link(QUAD, CARRY, 'q'), drop: this.link(DROP_VS, DROP, 'a'), light: this.link(QUAD, LIGHT, 'q') }
    this.quad = gl.createVertexArray()!
    this.quadBuf = gl.createBuffer()!
    gl.bindVertexArray(this.quad)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.dotData = new Float32Array((n + EXTRA) * 4)
    this.dots = gl.createVertexArray()!
    this.dotBuf = gl.createBuffer()!
    gl.bindVertexArray(this.dots)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf)
    gl.bufferData(gl.ARRAY_BUFFER, this.dotData.byteLength, gl.DYNAMIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0)
    gl.bindVertexArray(null)
  }

  private link(vs: string, fs: string, attr: string) {
    const gl = this.gl
    const p = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(p, s)
      gl.deleteShader(s)
    }
    gl.bindAttribLocation(p, 0, attr)
    gl.linkProgram(p)
    return p
  }

  private use(name: 'carry' | 'drop' | 'light', values: Record<string, readonly number[]>, samplers: string[] = []) {
    const gl = this.gl
    const p = this.progs[name]
    gl.useProgram(p)
    const loc = (u: string) => {
      const key = name + u
      if (!this.at.has(key)) this.at.set(key, gl.getUniformLocation(p, u))
      return this.at.get(key)!
    }
    for (const u in values) {
      const v = values[u]
      if (v.length === 2) gl.uniform2f(loc(u), v[0], v[1])
      else gl.uniform4f(loc(u), v[0], v[1], v[2], v[3])
    }
    samplers.forEach((s, i) => gl.uniform1i(loc(s), i))
  }

  private texture(w: number, h: number, draw: boolean, data: Float32Array | null = null): Tex {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.FLOAT, data)
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR)
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE)
    let fb: WebGLFramebuffer | null = null
    if (draw) {
      fb = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    return { tex, fb, w, h }
  }
  private drop(t: Tex | null) {
    if (!t) return
    this.gl.deleteTexture(t.tex)
    if (t.fb) this.gl.deleteFramebuffer(t.fb)
  }

  /** Grid data, resized when the simulation's grid is. */
  private grid(t: Tex | null, w: number, h: number, data: Float32Array): Tex {
    const gl = this.gl
    if (!t || t.w !== w || t.h !== h) {
      this.drop(t)
      return this.texture(w, h, false, data)
    }
    gl.bindTexture(gl.TEXTURE_2D, t.tex)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.FLOAT, data)
    return t
  }

  /** Call before update: clears the light and sizes it to the grid. */
  clearLight(sim: GasSim) {
    const n = sim.gw * sim.gh * 4
    if (this.light.length !== n) this.light = new Float32Array(n)
    else this.light.fill(0)
  }

  /** A lamp in the gas. */
  lamp(sim: GasSim, x: number, y: number, r: number, c: readonly number[], a: number) {
    const { box, gw, gh } = sim
    const cx = (box.x1 - box.x0) / (gw - 1)
    const cy = (box.y1 - box.y0) / (gh - 1)
    const i0 = Math.max(0, Math.ceil((x - r - box.x0) / cx))
    const i1 = Math.min(gw - 1, Math.floor((x + r - box.x0) / cx))
    const j0 = Math.max(0, Math.ceil((y - r - box.y0) / cy))
    const j1 = Math.min(gh - 1, Math.floor((y + r - box.y0) / cy))
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d2 = ((box.x0 + i * cx - x) ** 2 + (box.y0 + j * cy - y) ** 2) / (r * r)
        if (d2 >= 1) continue
        const w = a * (1 - d2) ** 2 * (0.35 + 0.65 / (1 + d2 * 14))
        const q = (j * gw + i) * 4
        this.light[q] += c[0] * w
        this.light[q + 1] += c[1] * w
        this.light[q + 2] += c[2] * w
      }
  }

  paint(sim: GasSim, o: { dt: number; glow: number; hole: number; shock: readonly number[]; keep: number; extra: readonly number[] }) {
    const { gl, g } = this
    g.flush()
    const back = gl.getParameter(gl.FRAMEBUFFER_BINDING) as WebGLFramebuffer | null
    const view = gl.getParameter(gl.VIEWPORT) as Int32Array
    const { box, gw, gh } = sim
    const bw = box.x1 - box.x0
    const bh = box.y1 - box.y0
    const px = Math.sqrt(190000 / (bw * bh))
    const w = Math.round(bw * px)
    const h = Math.round(bh * px)
    const carried = { was: this.was ?? box, box }
    if (!this.dye.length) this.dye = [this.texture(w, h, true), this.texture(w, h, true)]
    if (this.dye[0].w !== w || this.dye[0].h !== h) {
      // The view changed shape: the next carry redraws the old picture into the new frame.
      this.drop(this.dye[1])
      this.dye[1] = this.texture(w, h, true)
    }
    if (this.field.length !== gw * gh * 4) this.field = new Float32Array(gw * gh * 4)
    for (let i = 0, q = 0; i < gw * gh; i++, q += 4) {
      this.field[q] = sim.fx[i]
      this.field[q + 1] = sim.fy[i]
    }
    this.vel = this.grid(this.vel, gw, gh, this.field)
    this.lit = this.grid(this.lit, gw, gh, this.light)
    const b4 = (b: Box) => [b.x0, b.y0, b.x1, b.y1]

    if (o.dt > 0) {
      const to = this.dye[1]
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fb)
      gl.viewport(0, 0, to.w, to.h)
      gl.disable(gl.BLEND)
      gl.bindVertexArray(this.quad)
      this.use('carry', { was: b4(carried.was), box: b4(box), k: [o.dt, Math.exp(-o.dt / o.keep), sim.t, Math.min(0.2, o.dt * 1.25)], grid: [gw, gh] }, ['dye', 'vel'])
      this.bind(this.dye[0].tex, this.vel.tex)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

      const d = this.dotData
      let n = 0
      for (let i = 0; i < sim.n; i++) {
        const a = Math.min(1, sim.age[i] / 2.5, (sim.life[i] - sim.age[i]) / 2.5)
        if (a <= 0) continue
        d[n++] = sim.x[i]
        d[n++] = sim.y[i]
        d[n++] = sim.el[i]
        d[n++] = a * sim.bright[i] * (1 + Math.max(0, sim.tag[i]) * 1.3)
      }
      for (let i = 0; i < Math.min(o.extra.length, EXTRA * 4); i++) d[n++] = o.extra[i]
      gl.enable(gl.BLEND)
      gl.blendFunc(gl.ONE, gl.ONE)
      gl.bindVertexArray(this.dots)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dotBuf)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.subarray(0, n))
      // As much colour however many particles share the field.
      const each = ((bw * bh) / sim.n) * 1.9
      this.use('drop', { box: b4(box), k: [Math.max(3, px * 1.15), (o.dt / o.keep) * each * 1.25] })
      gl.drawArrays(gl.POINTS, 0, n / 4)
      const from = this.dye[0]
      this.dye = [to, from]
      if (from.w !== w || from.h !== h) {
        this.drop(from)
        this.dye[1] = this.texture(w, h, true)
      }
      this.was = { ...box }
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, back)
    gl.viewport(view[0], view[1], view[2], view[3])
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    gl.bindVertexArray(this.quad)
    this.use('light', {
      cam: [g.cam.x, g.cam.y, g.cam.s, 0], res: [g.w, g.h, g.mid.x, g.mid.y], box: b4(this.was ?? box),
      k: [sim.p, sim.t % 3600, o.glow, o.hole], shock: o.shock, grid: [gw, gh],
    }, ['dye', 'lit'])
    this.bind(this.dye[0].tex, this.lit.tex)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  private bind(a: WebGLTexture, b: WebGLTexture) {
    const gl = this.gl
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, b)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, a)
  }

  /** Forget the picture, for a new beginning. */
  wipe() {
    for (const t of this.dye) this.drop(t)
    this.dye = []
    this.was = null
  }

  dispose() {
    const gl = this.gl
    this.wipe()
    this.drop(this.vel)
    this.drop(this.lit)
    for (const p of Object.values(this.progs)) gl.deleteProgram(p)
    gl.deleteVertexArray(this.quad)
    gl.deleteVertexArray(this.dots)
    gl.deleteBuffer(this.quadBuf)
    gl.deleteBuffer(this.dotBuf)
  }
}
