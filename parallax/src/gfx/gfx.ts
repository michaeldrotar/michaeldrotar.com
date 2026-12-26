/**
 * A small WebGL2 renderer made of one idea: glowing signed-distance shapes,
 * drawn in HDR and bloomed. Everything in the game is drawn through it.
 *
 * World units are whatever the camera says. y points down. Colours are linear
 * RGB and may exceed 1 to bloom harder.
 */
export type RGB = readonly [number, number, number]

export interface Rect {
  left: number
  top: number
  right: number
  bottom: number
}

const FLOATS = 16
const MAX = 24000

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 q;
layout(location=1) in vec4 A; // p0, p1
layout(location=2) in vec4 B; // radius, thickness, glow, kind
layout(location=3) in vec4 C; // a0, span, glow strength, occlusion
layout(location=4) in vec4 D; // rgb, alpha
uniform vec4 uCam; // x, y, scale, pixel ratio
uniform vec4 uRes; // width, height, centre x, centre y (css px)
out vec2 vP; flat out vec4 vA, vB, vC, vD; flat out float vAA;
void main(){
  float pad = B.x + B.y + B.z + 2.0 / uCam.z;
  vec2 lo, hi, w;
  if (B.w < 0.5) {
    vec2 d = A.zw - A.xy; float L = length(d);
    vec2 t = L > 1e-6 ? d / L : vec2(1.0, 0.0); vec2 n = vec2(-t.y, t.x);
    vec2 m = (A.xy + A.zw) * 0.5;
    w = m + t * q.x * (L * 0.5 + pad) + n * q.y * pad;
  } else if (B.w > 2.5) {
    vec2 d = A.zw - A.xy; float L = max(length(d), 1e-6); vec2 t = d / L;
    w = (A.xy + A.zw) * 0.5 + d * 0.5 * q.x + vec2(-t.y, t.x) * q.y * pad;
  } else w = A.xy + q * pad;
  vP = w; vA = A; vB = B; vC = C; vD = D; vAA = 0.75 / (uCam.z * uCam.w);
  vec2 px = (w - uCam.xy) * uCam.z + uRes.zw;
  gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);
}`

const FS = `#version 300 es
precision highp float;
in vec2 vP; flat in vec4 vA, vB, vC, vD; flat in float vAA;
out vec4 o;
float seg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-9),0.,1.); return length(pa-ba*h); }
void main(){
  float d;
  if (vB.w < 0.5) { d = seg(vP, vA.xy, vA.zw) - vB.x; if (vB.y > 0.0) d = abs(d) - vB.y; }
  else if (vB.w < 1.5) {
    vec2 p = vP - vA.xy; float half_ = vC.y * 0.5; float mid = vC.x + half_;
    float c = cos(mid), s = sin(mid); p = vec2(c*p.x + s*p.y, -s*p.x + c*p.y); p.y = abs(p.y);
    vec2 e = vec2(cos(half_), sin(half_));
    float ang = atan(p.y, p.x);
    d = (vC.y >= 6.2831 || ang <= half_) ? abs(length(p) - vB.x) : length(p - e * vB.x);
    d -= vB.y;
  } else if (vB.w > 2.5) {
    vec2 t = normalize(vA.zw - vA.xy); vec2 p = vP - vA.xy; d = abs(p.x * -t.y + p.y * t.x) - vB.x;
  } else {
    vec2 p = vP - vA.xy; float n = vA.z; float an = 3.14159265 / n;
    float a = atan(p.y, p.x) - vC.x; a = mod(a, 2.0*an) - an;
    d = length(p) * cos(a) - vB.x * cos(an);
    if (vB.y > 0.0) d = abs(d) - vB.y;
  }
  float core = clamp(0.5 - d / (2.0 * vAA), 0.0, 1.0);
  float halo = 0.0;
  if (vB.z > 0.0) { float h = clamp(1.0 - max(d, 0.0) / vB.z, 0.0, 1.0); h *= h; halo = h * h * vC.z * 0.75; }
  float a = vD.a;
  o = vec4(vD.rgb * a * (core + halo * (1.0 - core)), core * a * vC.w);
}`

const QUAD_VS = `#version 300 es
layout(location=0) in vec2 q; out vec2 uv; void main(){ uv=q*.5+.5; gl_Position=vec4(q,0.,1.); }`

const DOWN = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px; uniform float first;
vec3 s(vec2 d){ vec3 c = texture(t, uv + d*px).rgb; if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*= l>0.? min(l*1.15,1.0):1.; c=min(c,vec3(12.)); } return c; }
void main(){ vec3 c = s(vec2(0.))*4.; c+=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)); o=vec4(c/8.,1.); }`

const UP = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t; uniform vec2 px;
void main(){ vec3 c=vec3(0.); 
c+=texture(t,uv+vec2(-2.,0.)*px).rgb+texture(t,uv+vec2(2.,0.)*px).rgb+texture(t,uv+vec2(0.,-2.)*px).rgb+texture(t,uv+vec2(0.,2.)*px).rgb;
c+=2.*(texture(t,uv+vec2(-1.,1.)*px).rgb+texture(t,uv+vec2(1.,1.)*px).rgb+texture(t,uv+vec2(-1.,-1.)*px).rgb+texture(t,uv+vec2(1.,-1.)*px).rgb);
o=vec4(c/12.,1.); }`

const FINAL = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D t, b; uniform float bloom, time, fade, vig; uniform vec3 tint;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
float h(vec2 p){ p=fract(p*vec2(443.897,441.423)); p+=dot(p,p.yx+19.19); return fract((p.x+p.y)*p.x); }
void main(){ vec3 c=texture(t,uv).rgb+texture(b,uv).rgb*bloom; 
vec2 v=uv-.5; c*=1.-vig*dot(v,v)*1.1; c=mix(tint,c,fade);

float l=dot(c,vec3(.25,.6,.15)); vec3 m=mix(aces(c*.8),c*(aces(vec3(l*.8)).x/max(l,1e-4)),.45); 
c=pow(clamp(m,0.,1.),vec3(1./1.95)); c=mix(vec3(dot(c,vec3(.3,.6,.1))),c,1.12); c=clamp(c,0.,1.);  c+=(h(uv*917.+fract(time))-.5)/160.; o=vec4(c,1.); }`

const SHADE_HEAD = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform vec4 uCam, uRes; uniform float uT; uniform vec4 uP[8];
/** World position of this pixel. */
vec2 world(){ vec2 px = vec2(uv.x, 1.-uv.y) * uRes.xy; return (px - uRes.zw) / uCam.z + uCam.xy; }
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
/** Tiny twinkling background stars. */
float dust(vec2 p, float dens){ vec2 i=floor(p), f=fract(p)-.5; float r=hash(i); if(r>dens) return 0.; vec2 c=(vec2(hash(i+3.1),hash(i+7.7))-.5)*.7; float d=length(f-c); float tw=.65+.35*sin(uT*(.4+r*9.)+r*600.); return smoothstep(.09,0.,d)*tw*(.3+.7*hash(i+1.7)); }
`

interface Target {
  fb: WebGLFramebuffer
  tex: WebGLTexture
  w: number
  h: number
}

interface TextItem {
  s: string
  x: number
  y: number
  size: number
  css: string
  align: CanvasTextAlign
  weight: number
}

export const rgbCss = (c: RGB, a = 1) => {
  const f = (v: number) => Math.round(255 * Math.pow(Math.min(1, Math.max(0, v)), 1 / 2.2))
  return `rgba(${f(c[0])},${f(c[1])},${f(c[2])},${a})`
}

export class Gfx {
  gl: WebGL2RenderingContext
  /** Seconds since start. */
  t = 0
  /** Canvas size in CSS pixels. */
  w = 1
  h = 1
  /** Region not covered by the HUD, in CSS pixels. */
  free: Rect = { left: 0, top: 0, right: 1, bottom: 1 }
  cam = { x: 0, y: 0, s: 1 }
  /** Screen position the camera looks from. */
  mid = { x: 0, y: 0 }
  /** 1 = full picture, 0 = the fade colour. */
  fade = 1
  fadeTo: RGB = [0, 0, 0]
  bloom = 0.55
  vignette = 1
  /** Multiplies every alpha; for cross-fading whole scenes. */
  alpha = 1
  quality = 1

  private data = new Float32Array(MAX * FLOATS)
  private n = 0
  private prog: WebGLProgram
  private post: Record<string, WebGLProgram> = {}
  private shades = new Map<string, WebGLProgram>()
  private loc = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>()
  private vao: WebGLVertexArrayObject
  private quad: WebGLVertexArrayObject
  private buf: WebGLBuffer
  private hdr!: Target
  private chain: Target[] = []
  private dpr = 1
  private texts: TextItem[] = []
  private ctx: CanvasRenderingContext2D
  private textDirty = false

  constructor(
    private canvas: HTMLCanvasElement,
    private over: HTMLCanvasElement,
  ) {
    const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('webgl2')
    this.gl = gl
    this.ctx = over.getContext('2d')!
    gl.getExtension('EXT_color_buffer_float')
    gl.getExtension('EXT_color_buffer_half_float')
    gl.getExtension('OES_texture_float_linear')
    this.prog = this.link(VS, FS)
    this.post = { down: this.link(QUAD_VS, DOWN), up: this.link(QUAD_VS, UP), final: this.link(QUAD_VS, FINAL) }
    const q = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, q)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    this.quad = gl.createVertexArray()!
    gl.bindVertexArray(this.quad)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    this.buf = gl.createBuffer()!
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i + 1)
      gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, FLOATS * 4, i * 16)
      gl.vertexAttribDivisor(i + 1, 1)
    }
    this.resize()
  }

  private link(vs: string, fs: string) {
    const gl = this.gl
    const p = gl.createProgram()!
    for (const [type, src] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader')
      gl.attachShader(p, s)
    }
    gl.linkProgram(p)
    return p
  }

  private u(p: WebGLProgram, name: string) {
    let m = this.loc.get(p)
    if (!m) this.loc.set(p, (m = new Map()))
    if (!m.has(name)) m.set(name, this.gl.getUniformLocation(p, name))
    return m.get(name)!
  }

  private target(w: number, h: number): Target {
    const gl = this.gl
    const tex = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
    for (const [k, v] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v)
    const fb = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { fb, tex, w, h }
  }

  resize() {
    const gl = this.gl
    const w = this.canvas.clientWidth || innerWidth
    const h = this.canvas.clientHeight || innerHeight
    const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality
    if (w === this.w && h === this.h && dpr === this.dpr && this.hdr) return
    this.w = w
    this.h = h
    this.dpr = dpr
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    const od = Math.min(devicePixelRatio || 1, 2)
    this.over.width = Math.round(w * od)
    this.over.height = Math.round(h * od)
    for (const t of [this.hdr, ...this.chain])
      if (t) {
        gl.deleteFramebuffer(t.fb)
        gl.deleteTexture(t.tex)
      }
    this.hdr = this.target(this.canvas.width, this.canvas.height)
    this.chain = []
    let cw = this.canvas.width
    let ch = this.canvas.height
    for (let i = 0; i < 6 && Math.min(cw, ch) > 16; i++) {
      cw = Math.max(1, cw >> 1)
      ch = Math.max(1, ch >> 1)
      this.chain.push(this.target(cw, ch))
    }
  }

  /** Centre the camera on a world box so all of it fits in the free region. */
  fit(halfW: number, halfH: number, x = 0, y = 0, margin = 12) {
    const f = this.free
    const fw = Math.max(40, f.right - f.left - margin * 2)
    const fh = Math.max(40, f.bottom - f.top - margin * 2)
    this.flush()
    this.mid = { x: (f.left + f.right) / 2, y: (f.top + f.bottom) / 2 }
    this.cam = { x, y, s: Math.min(fw / (2 * halfW), fh / (2 * halfH)) }
  }

  look(x: number, y: number, s: number, midX = this.w / 2, midY = this.h / 2) {
    this.flush()
    this.cam = { x, y, s }
    this.mid = { x: midX, y: midY }
  }

  toWorld(px: number, py: number) {
    return { x: (px - this.mid.x) / this.cam.s + this.cam.x, y: (py - this.mid.y) / this.cam.s + this.cam.y }
  }

  toScreen(x: number, y: number) {
    return { x: (x - this.cam.x) * this.cam.s + this.mid.x, y: (y - this.cam.y) * this.cam.s + this.mid.y }
  }

  begin(t: number) {
    const gl = this.gl
    this.t = t
    this.n = 0
    this.alpha = 1
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.hdr.fb)
    gl.viewport(0, 0, this.hdr.w, this.hdr.h)
    gl.clearColor(0, 0, 0, 1)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  private push(
    x0: number, y0: number, x1: number, y1: number,
    r: number, th: number, glow: number, kind: number,
    a0: number, span: number, gs: number, occ: number,
    c: RGB, a: number,
  ) {
    if (a * this.alpha <= 0.002) return
    if (this.n >= MAX) this.flush()
    const d = this.data
    let i = this.n++ * FLOATS
    d[i++] = x0; d[i++] = y0; d[i++] = x1; d[i++] = y1
    d[i++] = r; d[i++] = th; d[i++] = glow; d[i++] = kind
    d[i++] = a0; d[i++] = span; d[i++] = gs; d[i++] = occ
    d[i++] = c[0]; d[i++] = c[1]; d[i++] = c[2]; d[i] = a * this.alpha
  }

  /** Filled disc. `glow` is the halo's reach in world units, `occ` how much it hides what is behind (0 = pure light). */
  disc(x: number, y: number, r: number, c: RGB, a = 1, glow = 0, gs = 0.6, occ = 0) {
    this.push(x, y, x, y, r, 0, glow, 0, 0, 0, gs, occ, c, a)
  }

  /** Round-ended line of half-width `r`. */
  line(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB, a = 1, glow = 0, gs = 0.6, occ = 0) {
    this.push(x0, y0, x1, y1, r, 0, glow, 0, 0, 0, gs, occ, c, a)
  }

  /** Square-ended line, for chains of segments that must join without beading. */
  strip(x0: number, y0: number, x1: number, y1: number, r: number, c: RGB, a = 1, glow = 0, gs = 0.6, occ = 0) {
    this.push(x0, y0, x1, y1, r, 0, glow, 3, 0, 0, gs, occ, c, a)
  }

  /** Outline of a circle. `th` is half-thickness. */
  ring(x: number, y: number, r: number, th: number, c: RGB, a = 1, glow = 0, gs = 0.6, occ = 0) {
    this.push(x, y, 0, 0, r, th, glow, 1, 0, 6.2832, gs, occ, c, a)
  }

  /** Part of a circle, from angle `from` through `span` radians, round ends. */
  arc(x: number, y: number, r: number, th: number, from: number, span: number, c: RGB, a = 1, glow = 0, gs = 0.6, occ = 0) {
    if (span < 0) {
      from += span
      span = -span
    }
    this.push(x, y, 0, 0, r, th, glow, 1, from, Math.min(span, 6.2832), gs, occ, c, a)
  }

  /** Regular polygon with circumradius `r`. `th` > 0 draws only the outline. */
  poly(x: number, y: number, r: number, sides: number, rot: number, c: RGB, a = 1, th = 0, glow = 0, gs = 0.6, occ = 0) {
    this.push(x, y, sides, 0, r, th, glow, 2, rot, 0, gs, occ, c, a)
  }

  /** Text, drawn above everything in world position; `size` is in CSS pixels. */
  text(s: string, x: number, y: number, size: number, c: RGB, a = 1, align: CanvasTextAlign = 'center', weight = 400) {
    if (a * this.alpha < 0.01) return
    const p = this.toScreen(x, y)
    this.texts.push({ s, x: p.x, y: p.y, size, css: rgbCss(c, a * this.alpha), align, weight })
  }

  flush() {
    if (!this.n) return
    const gl = this.gl
    gl.useProgram(this.prog)
    this.camera(this.prog)
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf)
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * FLOATS))
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.n)
    this.n = 0
  }

  private camera(p: WebGLProgram) {
    const gl = this.gl
    gl.uniform4f(this.u(p, 'uCam'), this.cam.x, this.cam.y, this.cam.s, this.dpr)
    gl.uniform4f(this.u(p, 'uRes'), this.w, this.h, this.mid.x, this.mid.y)
  }

  /**
   * Full-screen shader pass. `body` is GLSL that must define `void main()` and
   * write premultiplied colour to `o`. Helpers: world(), hash, noise, fbm,
   * dust; uniforms uT (seconds) and uP[8]. `o.a` hides what is behind it.
   */
  shade(body: string, params: readonly (readonly number[])[] = []) {
    this.flush()
    const gl = this.gl
    let p = this.shades.get(body)
    if (!p) this.shades.set(body, (p = this.link(QUAD_VS, SHADE_HEAD + body)))
    gl.useProgram(p)
    this.camera(p)
    gl.uniform1f(this.u(p, 'uT'), this.t % 3600)
    const v = new Float32Array(32)
    params.forEach((q, i) => v.set(q.slice(0, 4), i * 4))
    gl.uniform4fv(this.u(p, 'uP'), v)
    gl.bindVertexArray(this.quad)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  end() {
    this.flush()
    const gl = this.gl
    gl.disable(gl.BLEND)
    gl.bindVertexArray(this.quad)
    let p = this.post.down
    gl.useProgram(p)
    let src: Target = this.hdr
    this.chain.forEach((t, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb)
      gl.viewport(0, 0, t.w, t.h)
      gl.bindTexture(gl.TEXTURE_2D, src.tex)
      gl.uniform2f(this.u(p, 'px'), 1 / src.w, 1 / src.h)
      gl.uniform1f(this.u(p, 'first'), i ? 0 : 1)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      src = t
    })
    p = this.post.up
    gl.useProgram(p)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    for (let i = this.chain.length - 1; i > 0; i--) {
      const s = this.chain[i]
      const d = this.chain[i - 1]
      gl.bindFramebuffer(gl.FRAMEBUFFER, d.fb)
      gl.viewport(0, 0, d.w, d.h)
      gl.bindTexture(gl.TEXTURE_2D, s.tex)
      gl.uniform2f(this.u(p, 'px'), 0.5 / s.w, 0.5 / s.h)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
    gl.disable(gl.BLEND)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.viewport(0, 0, this.canvas.width, this.canvas.height)
    p = this.post.final
    gl.useProgram(p)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, this.chain[0].tex)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, this.hdr.tex)
    gl.uniform1i(this.u(p, 't'), 0)
    gl.uniform1i(this.u(p, 'b'), 1)
    gl.uniform1f(this.u(p, 'bloom'), (this.bloom * 2.2) / this.chain.length)
    gl.uniform1f(this.u(p, 'time'), this.t % 100)
    gl.uniform1f(this.u(p, 'fade'), this.fade)
    gl.uniform1f(this.u(p, 'vig'), this.vignette)
    gl.uniform3f(this.u(p, 'tint'), this.fadeTo[0], this.fadeTo[1], this.fadeTo[2])
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    this.drawText()
  }

  private drawText() {
    if (!this.texts.length && !this.textDirty) return
    const c = this.ctx
    const d = this.over.width / this.w
    c.setTransform(d, 0, 0, d, 0, 0)
    c.clearRect(0, 0, this.w, this.h)
    c.textBaseline = 'middle'
    c.globalAlpha = this.fade
    for (const t of this.texts) {
      c.font = `${t.weight} ${t.size}px "Outfit Variable", system-ui, sans-serif`
      c.textAlign = t.align
      c.fillStyle = t.css
      c.fillText(t.s, t.x, t.y)
    }
    c.globalAlpha = 1
    this.textDirty = this.texts.length > 0
    this.texts = []
  }
}
