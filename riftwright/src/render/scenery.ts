import * as THREE from 'three';
import { RNG, TAU, clamp } from '../core/util';
import { BIOMES, type BiomeId } from '../data/maps';
import { TILE, type GameMap, type Solid } from '../sim/map';
import { NOISE } from './geo';
import { prop, variants } from './props';
import { Batch, animDepth, creatureMaterial, uTime } from './units';

const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler();
const place = (b: Batch, x: number, y: number, z: number, ry: number, sx = 1, sy = sx, sz = sx, tilt = 0) => { P.set(x, y, z); E.set(tilt, ry, tilt * 0.6); Q.setFromEuler(E); S.set(sx, sy, sz); M.compose(P, Q, S); b.add(M, 0, 0, 0, 0, 0, 0, 0, 0, (((x * 7.1 + z * 3.3) % 6.28) + 6.28) % 6.28); };
const hash2 = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v; };
/** How far the land goes on past the edge, and the width of the station's deck beyond it. */
const OUT = 90, HULL = 2.2;

/* ── Ground data ───────────────────────────────────────────── */
/** Texels per tile. */
const PX = 8;
const dataTex = (d: Uint8Array, n: number) => { const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
/** Signed distance to each kind of difficult ground, one kind per channel: 128 is the tile edge, 255 is two metres inside. */
function terrainTex(m: GameMap) {
  const N = m.n * PX, d = new Uint8Array(N * N * 4); if (!m.terrain.some(Boolean)) return dataTex(new Uint8Array(4), 1);
  const kind = (i: number, j: number) => m.terrain[clamp(j, 0, m.n - 1) * m.n + clamp(i, 0, m.n - 1)];
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const i = Math.floor(px / PX), j = Math.floor(py / PX), x = ((px + 0.5) / PX - i) * TILE, y = ((py + 0.5) / PX - j) * TILE, own = kind(i, j);
    for (let c = 1; c <= 4; c++) { let best = 2; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { if ((!a && !b) || (kind(i + a, j + b) === c) === (own === c)) continue; const dx = a < 0 ? x : a > 0 ? TILE - x : 0, dy = b < 0 ? y : b > 0 ? TILE - y : 0; best = Math.min(best, Math.hypot(dx, dy)); } d[(py * N + px) * 4 + c - 1] = Math.round(127.5 + (own === c ? 1 : -1) * best * 63.7); }
  }
  // Two box blurs round the corners; straight edges stay where they were.
  const e = new Uint8Array(d.length), blur = (a: Uint8Array, b: Uint8Array, step: number, along: (i: number) => number) => { for (let i = 0; i < a.length; i += 4) { const at = along(i / 4); for (let c = 0; c < 4; c++) { let sum = 0; for (let k = -2; k <= 2; k++) sum += a[i + clamp(k, -at, N - 1 - at) * step * 4 + c]; b[i + c] = Math.round(sum / 5); } } };
  blur(d, e, 1, (i) => i % N); blur(e, d, N, (i) => Math.floor(i / N)); return dataTex(d, N);
}
/** Worn tracks from the base out to the portals, buildings and quest sites, avoiding anything solid. */
function tracks(m: GameMap) {
  const n = m.n, block = new Uint8Array(n * n), tile = (v: number) => clamp(Math.floor((v + m.half) / TILE), 0, n - 1), mid = (i: number) => (i + 0.5) * TILE - m.half;
  for (const s of m.solids) { const w = s.r || s.hw, d = s.r || s.hd; for (let j = tile(s.z - d + 0.3); j <= tile(s.z + d - 0.3); j++) for (let i = tile(s.x - w + 0.3); i <= tile(s.x + w - 0.3); i++) block[j * n + i] = 1; } for (const c of m.decor) if (c.id === 'crop') block[tile(c.z) * n + tile(c.x)] = 1;
  const front = m.baseSolid.z + m.baseSolid.hd + 2, start = tile(front) * n + tile(m.base.x), cost = new Float32Array(n * n).fill(1e9), from = new Int32Array(n * n).fill(-1); cost[start] = 0; const open = [start];
  while (open.length) { let b = 0; for (let i = 1; i < open.length; i++) if (cost[open[i]] < cost[open[b]]) b = i; const at = open.splice(b, 1)[0], x = at % n, z = (at - x) / n; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Z = z + dz; if ((!dx && !dz) || X < 0 || Z < 0 || X >= n || Z >= n) continue; const k = Z * n + X; if (block[k] || (dx && dz && (block[z * n + X] || block[Z * n + x]))) continue; const c = cost[at] + Math.hypot(dx, dz) * (1 + (m.terrain[k] ? 3 : 0) + hash2(X, Z) * 0.8); if (c < cost[k] - 1e-4) { if (cost[k] > 1e8) open.push(k); cost[k] = c; from[k] = at; } } }
  const lines: number[][] = [[m.base.x, front, m.base.x, front + 1]]; for (const g of [...m.portals, ...m.sites, ...m.barns.map((s) => ({ x: s.x, z: s.z + s.hd + 2 }))]) { let k = tile(g.z) * n + tile(g.x); if (from[k] < 0) continue; let pts: number[][] = [[g.x, g.z]]; while (k !== start && k >= 0) { k = from[k]; if (k >= 0) pts.push([mid(k % n), mid(Math.floor(k / n))]); } for (let r = 0; r < 2; r++) pts = pts.flatMap((p, i) => (i && i < pts.length - 1 ? [[p[0] * 0.75 + pts[i - 1][0] * 0.25, p[1] * 0.75 + pts[i - 1][1] * 0.25], [p[0] * 0.75 + pts[i + 1][0] * 0.25, p[1] * 0.75 + pts[i + 1][1] * 0.25]] : [p])); for (let i = 1; i < pts.length; i++) lines.push([...pts[i - 1], ...pts[i]]); }
  return lines;
}
/** r: ploughed soil, g: distance to the nearest track (4 m to 0), b: distance to the nearest solid (2 m to 0), a: distance to the base (12 m to 0). */
function wearTex(m: GameMap) {
  const N = m.n * PX, q = PX / TILE, d = new Uint8Array(N * N * 4);
  const paint = (x0: number, z0: number, x1: number, z1: number, c: number, f: (x: number, z: number) => number) => { const a = (v: number, up: boolean) => clamp((up ? Math.ceil : Math.floor)((v + m.half) * q), 0, N); for (let j = a(z0, false); j < a(z1, true); j++) for (let i = a(x0, false); i < a(x1, true); i++) { const o = (j * N + i) * 4 + c, v = Math.round(clamp(f((i + 0.5) / q - m.half, (j + 0.5) / q - m.half)) * 255); if (v > d[o]) d[o] = v; } };
  for (const c of m.decor) if (c.id === 'crop') paint(c.x - 3, c.z - 3, c.x + 3, c.z + 3, 0, (x, z) => 1 - Math.max(Math.abs(x - c.x) - 1.9, Math.abs(z - c.z) - 1.9, 0));
  for (const [ax, az, bx, bz] of tracks(m)) { const lx = bx - ax, lz = bz - az, L = lx * lx + lz * lz || 1; paint(Math.min(ax, bx) - 4, Math.min(az, bz) - 4, Math.max(ax, bx) + 4, Math.max(az, bz) + 4, 1, (x, z) => { const t = clamp(((x - ax) * lx + (z - az) * lz) / L); return 1 - Math.hypot(x - ax - lx * t, z - az - lz * t) / 4; }); }
  for (const s of m.solids) { const w = s.r || s.hw, h = s.r || s.hd; paint(s.x - w - 2, s.z - h - 2, s.x + w + 2, s.z + h + 2, 2, (x, z) => 1 - (s.r ? Math.max(0, Math.hypot(x - s.x, z - s.z) - s.r) : Math.hypot(Math.max(0, Math.abs(x - s.x) - w), Math.max(0, Math.abs(z - s.z) - h))) / 2); }
  const b = m.baseSolid; paint(b.x - b.hw - 12, b.z - b.hd - 12, b.x + b.hw + 12, b.z + b.hd + 12, 3, (x, z) => 1 - Math.hypot(Math.max(0, Math.abs(x - b.x) - b.hw), Math.max(0, Math.abs(z - b.z) - b.hd)) / 12);
  return dataTex(d, N);
}

/* ── Ground shader ─────────────────────────────────────────── */
/* Each look starts from p (metres), big, mid, fine, gr (noise), road and rut (tracks), yard (near the base), steep, out (metres past the edge)
   and sets c (colour), K (gloss), metal and gl (glow). */
const LOOK: Record<BiomeId, string> = {
  farm: `c=mix(cA,cB,smoothstep(.38,.68,big*.6+mid*.4)); c*=.8+.34*mid; c=mix(c,vec3(.17,.24,.07),smoothstep(.55,.75,fb(wp*.33+4.))*.45);
    c*=.86+.28*vn(vec3(p.x*7.,0.,p.y*2.6)); float dot1=hh(floor(p*1.6)).x; c=mix(c,hh(floor(p*1.6)+9.).y>.5?vec3(.85,.8,.6):vec3(.8,.55,.08),step(.965,dot1)*smoothstep(.16,.1,length(fract(p*1.6)-.5))*.8);
    vec3 dirt=mix(vec3(.30,.19,.105),vec3(.43,.30,.17),mid)*(.82+.3*gr); float r1=smoothstep(.36,.6,road+(fine-.5)*.34); c=mix(c,dirt,r1*.92); c=mix(c,cA*.95,r1*smoothstep(.2,.05,abs(rut))*.55*step(road,.99)); c*=1.-.32*r1*smoothstep(.34,.0,abs(abs(rut)-.85))*smoothstep(.2,.7,road);
    c=mix(c,dirt*1.06,smoothstep(.72,.9,yard+(mid-.5)*.4)*.85);
    float pl=smoothstep(.25,.7,plough+(fine-.5)*.3); vec3 soil=mix(vec3(.11,.062,.035),vec3(.25,.15,.085),smoothstep(.1,.9,.5+.5*cos(p.y*6.2832+3.1416)))*(.8+.45*gr); c=mix(c,soil,pl);
    float fd=smoothstep(3.,9.,out1); if(fd>0.){ vec2 cell=floor(p/26.+vec2(vn(vec3(p.y*.05,1.,0.)),0.)); float h=hh(cell).x; vec3 fc=h<.3?vec3(.52,.42,.15):h<.55?vec3(.2,.27,.08):h<.8?vec3(.33,.33,.11):vec3(.27,.17,.09); float hedge=smoothstep(.05,.02,min(abs(fract(p.x/26.+vn(vec3(p.y*.05,1.,0.)))-.5),abs(fract(p.y/26.)-.5))*-1.+.5); fc*=.85+.22*sin((h>.5?p.x:p.y)*2.4); c=mix(c,fc*(.8+.3*mid),fd*.75); c=mix(c,vec3(.1,.15,.045),fd*hedge); }
    c=mix(c,cR*(.7+.4*gr),steep*.8);`,
  mesa: `c=mix(cA,cB,smoothstep(.32,.64,big*.6+mid*.4)); c*=.84+.3*mid; float ck=crack(p*.3+mid*.7), bare=smoothstep(.55,.4,big*.6+mid*.4); c*=mix(1.,.62+.38*smoothstep(0.,.07,ck),bare); c*=.92+.16*gr; float peb=crack(p*2.1); c=mix(c,cR*1.35,smoothstep(.5,.62,peb)*smoothstep(.5,.75,fine)*.5);
    float r1=smoothstep(.34,.62,road+(fine-.5)*.3); c=mix(c,vec3(.36,.19,.11)*(.85+.3*gr),r1*.6); c*=1.-.28*r1*smoothstep(.3,.0,abs(abs(rut)-.85)); c=mix(c,vec3(.40,.22,.13)*(.85+.3*gr),smoothstep(.74,.92,yard+(mid-.5)*.4)*.6);
    float yy=vW.y*.9+mid*1.1+gr*.12, st=hh(vec2(floor(yy*1.7),3.)).x*.8+.2*smoothstep(.0,.2,fract(yy*1.7)); c=mix(c,mix(cR,vec3(.62,.33,.15),st)*(.8+.3*gr),steep);`,
  jungle: `c=mix(cA,cB,smoothstep(.38,.72,big*.55+mid*.45)); c*=.74+.45*mid; float lf=crack(p*1.7+mid); c=mix(c,vec3(.25,.2,.07),smoothstep(.42,.6,lf)*smoothstep(.45,.65,fine)*.6); c=mix(c,vec3(.17,.27,.09),smoothstep(.5,.78,fb(wp*.42+12.))*.55); c*=.85+.3*gr;
    float r1=smoothstep(.4,.66,road+(fine-.5)*.34); c=mix(c,vec3(.27,.23,.13)*(.8+.35*gr),r1*.75); c*=1.-.2*r1*smoothstep(.3,.0,abs(abs(rut)-.85)); c=mix(c,vec3(.30,.25,.15)*(.8+.35*gr),smoothstep(.74,.92,yard+(mid-.5)*.4)*.8);
    c=mix(c,mix(cR*.9,cA*1.2,smoothstep(.45,.6,mid))*(1.1+.5*gr),steep);`,
  tundra: `float rip=vn(vec3(p.x*.5+p.y*.22,0.,p.y*1.5-p.x*.6)); c=mix(cB,vec3(.93,.96,.98),smoothstep(.35,.7,rip)); c=mix(c,cA,smoothstep(.55,.72,big*.6+mid*.4)*.8); c=mix(c,vec3(.27,.31,.34)*(.8+.4*gr),smoothstep(.68,.74,fb(wp*.2+31.)+(fine-.5)*.1)*.7); c*=.95+.08*gr;
    float r1=smoothstep(.36,.6,road+(fine-.5)*.2); c=mix(c,vec3(.50,.58,.64),r1*.55); float tr=smoothstep(.36,.22,abs(abs(rut)-.9)); c*=1.-.34*r1*tr*(.6+.4*step(.5,fract((p.x+p.y)*1.6))); c=mix(c,vec3(.44,.50,.55)*(.85+.25*gr),smoothstep(.76,.93,yard+(mid-.5)*.3)*.65);
    float yy=vW.y*.9+mid*1.1+gr*.12, st=hh(vec2(floor(yy*1.7),3.)).x*.8+.2*smoothstep(.0,.2,fract(yy*1.7)); c=mix(c,mix(cR,vec3(.55,.72,.82),st)*(.85+.2*gr),steep*.85); K=.15;`,
  foundry: `vec2 sl=abs(fract(p/6.)-.5)*6.; float seam=smoothstep(2.88,2.95,max(sl.x,sl.y)); float t=hh(floor(p/6.)+3.).x; c=mix(cA,cB,mid*.7+t*.3)*(.85+.4*t); c*=.88+.24*gr; c=mix(c,vec3(.035,.03,.028),smoothstep(.5,.72,fb(wp*.19+8.))*.6); c*=1.-seam*.6; float ck=crack(p*.4+mid); c*=.72+.28*smoothstep(0.,.05,ck); c=mix(c,vec3(.14,.075,.05),smoothstep(.58,.8,fb(wp*.5+40.))*.4);
    float r1=smoothstep(.52,.56,road); vec2 tp=fract(vec2(p.x+p.y,p.x-p.y)*1.1)-.5; float tread=smoothstep(.2,.12,abs(tp.x*tp.y)*8.); vec3 pl=vec3(.14,.13,.13)*(.85+.3*mid)*(1.+.3*tread); c=mix(c,pl,r1*.85); float ed=smoothstep(.06,.0,abs(road-.57)); c=mix(c,vec3(.55,.30,.04)*(.6+.5*fine),ed*step(.5,fract((p.x+p.y)*.6))*.8); metal=r1*.5; K=r1*.45;
    c=mix(c,vec3(dot(c,vec3(.33)))*vec3(.9,1.,1.12),.5); c=mix(c,vec3(.13,.115,.11)*(1.+.8*gr),steep*.8); gl=smoothstep(.06,.0,crack(p*.21+mid*.8))*smoothstep(7.,13.,out1)*.8;`,
  station: `vec2 g4=p/4., id=floor(g4), f4=abs(fract(g4)-.5)*4.; float t=hh(id).x; vec2 g1=p/vec2(t>.5?2.:4.,t>.5?4.:2.); vec2 f1=abs(fract(g1)-.5)*vec2(t>.5?2.:4.,t>.5?4.:2.); vec2 hf=vec2(t>.5?1.:2.,t>.5?2.:1.)-f1; float sub=min(hf.x,hf.y);
    c=mix(cA,cB,.25+.55*hh(floor(g1)+7.).x)*1.05; c*=.88+.2*mid; c*=.9+.14*vn(vec3(p.x*(t>.5?1.:14.),2.,p.y*(t>.5?14.:1.))); K=.42; metal=.55; float sm=smoothstep(.05,.015,sub); c*=1.-.72*sm; c+=vec3(.05)*smoothstep(.1,.06,sub)*(1.-sm);
    vec2 bo=abs(hf-.2); c=mix(c,vec3(.33),smoothstep(.07,.05,length(bo))*.7); if(t>.9){ float in1=step(max(f4.x,f4.y),1.35); c=mix(c,vec3(.02,.024,.03),in1*step(.45,fract(p.y*2.5))); c=mix(c,vec3(.30,.34,.38),in1*step(1.2,max(f4.x,f4.y))); }
    else if(t<.035){ float in2=step(max(f4.x,f4.y),1.1); gl=in2*step(.95,max(f4.x,f4.y))*.3; }
    float ln=smoothstep(.028,.02,abs(road-.55)); c=mix(c,vec3(.75,.50,.09),ln*(.55+.45*smoothstep(.3,.5,fine))); c=mix(c,c*1.25,smoothstep(.55,.56,road)*.6); float yl=smoothstep(.02,.012,abs(yard-.8)); c=mix(c,vec3(.7,.75,.8),yl*.8);
    float rim=smoothstep(-1.6,-1.55,out1)*step(out1,.05); c=mix(c,mix(vec3(.62,.38,.05),vec3(.03),step(.5,fract((p.x+p.y)*.35))),rim*(.6+.35*fine)); c=mix(c,vec3(.05,.06,.075),steep);`,
  glass: `float ck=crack(p*.32+mid*.35); float fc=hh(floor(p*.32)).x; c=mix(cA,cB,smoothstep(.3,.68,big*.55+mid*.45)); c*=.82+.32*mid; vec3 iri=.5+.5*cos(6.283*(vec3(.0,.33,.67)+big*1.6+mid*.6)); c=mix(c,iri*vec3(.62,.55,.8),.1); c=mix(vec3(dot(c,vec3(.35,.45,.2))),c,.78); c*=.8+.2*smoothstep(0.,.05,ck); c=mix(c,vec3(.74,.66,.92),smoothstep(.05,.0,ck)*.4); K=.35+.3*smoothstep(.4,.6,big); c*=.94+.1*gr;
    float r1=smoothstep(.45,.62,road+(fine-.5)*.2); c=mix(c,vec3(.50,.45,.66),r1*.45); gl=smoothstep(.03,.0,abs(road-.72))*.14; float yy=vW.y*.9+mid*1.1+gr*.12, st=hh(vec2(floor(yy*1.7),3.)).x*.8+.2*smoothstep(.0,.2,fract(yy*1.7)); c=mix(c,mix(cR,cB*1.2,st)*(.85+.25*gr),steep);`,
  hollow: `float ck=crack(p*.26+mid*.9), ck2=crack(p*.95+4.); c=mix(cA,cB,smoothstep(.34,.68,big*.55+mid*.45)); c*=.78+.4*mid; c*=.7+.3*smoothstep(0.,.1,ck2); c=mix(c,vec3(.19,.12,.27),smoothstep(.5,.78,fb(wp*.4+20.))*.45); c*=.9+.2*gr; K=.25*smoothstep(.45,.65,big);
    float r1=smoothstep(.45,.66,road+(fine-.5)*.3); c=mix(c,vec3(.20,.155,.29)*(.8+.4*gr),r1*.42); gl=smoothstep(.03,.0,ck)*smoothstep(.52,.64,big)*.16*(1.-r1); float yy=vW.y*.9+mid*1.1+gr*.12, st=hh(vec2(floor(yy*1.7),3.)).x*.8+.2*smoothstep(.0,.2,fract(yy*1.7)); c=mix(c,mix(cR,vec3(.20,.13,.36),st)*(.9+.5*gr),steep); gl+=smoothstep(.05,.0,ck)*smoothstep(4.,12.,out1)*.25;`,
};
/** Overall brightness, so units stand out from the ground on every map. */
const GAIN: Record<BiomeId, number> = { farm: 1.02, mesa: 0.86, jungle: 1.4, tundra: 0.66, foundry: 1.7, station: 1.25, glass: 0.92, hollow: 1.75 };
const FLAT = new Set<BiomeId>(['mesa', 'tundra', 'foundry', 'glass', 'hollow']);
function groundMaterial(m: GameMap, detail: boolean, tT: THREE.Texture, tW: THREE.Texture) {
  const id = m.biome, pal = BIOMES[id].pal, mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, flatShading: FLAT.has(id) }); const c = (h: string) => ({ value: new THREE.Color(h) }); const kinds = [1, 2, 3, 4].filter((t) => m.terrain.includes(t));
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { cA: c(pal.ground), cB: c(pal.ground2), cC: c(pal.accent), cR: c(pal.rock), uTime, tT: { value: tT }, tW: { value: tW }, uHalf: { value: m.half } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying float vNy;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vNy=normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying float vNy; uniform vec3 cA,cB,cC,cR; uniform float uTime,uHalf; uniform sampler2D tT,tW;${NOISE}
      float fb(vec3 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17;}
      vec2 hh(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
      float crack(vec2 x){vec2 n=floor(x),f=fract(x);float a=8.,b=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=hh(n+g);float d=length(g+o-f);if(d<a){b=a;a=d;}else if(d<b)b=d;}return b-a;}
      // Metres inside each kind of difficult ground, with a wandering edge.
      vec4 land(vec2 p){ vec2 w=(vec2(vn(vec3(p*.6,3.)),vn(vec3(p*.6,47.)))-.5)*.9; vec4 t=(texture2D(tT,(p+w+uHalf)/(2.*uHalf))-.5)*4.; vec2 e=abs(p)-uHalf; return max(e.x,e.y)>.4?vec4(-2.):t+(vn(vec3(p*2.9,9.))-.5)*.26; }
      float K=0.,metal=0.,gl=0.; vec4 T=vec4(-2.);
      float gBump(vec3 p,vec4 t){ float h=${id === 'station' ? 'vn(p*3.)*.04' : 'fb(p*.9)*.6+vn(p*5.)*.25'};
        ${kinds.includes(1) ? 'float s=smoothstep(-.4,.9,t.x); h=mix(h,.55+.16*sin(p.x*2.6+p.z*1.1+vn(p*.6)*7.)+fb(p*.8)*.35,s); h+=s*.35;' : ''}
        ${kinds.includes(2) ? 'float u=smoothstep(-.3,.5,t.y); h=mix(h,vn(p*1.1)*.22,u)-u*.35;' : ''}
        ${kinds.includes(3) ? 'float v=smoothstep(-.2,.3,t.z); h=mix(h,vn(p*.5)*.12,v)-v*.18;' : ''}
        ${kinds.includes(4) ? 'float l=smoothstep(-.3,.4,t.w); h=mix(h,smoothstep(0.,.22,crack(p.xz*.62+vn(p*.7)*.8))*.55,l)-l*.45;' : ''} return h; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 wp=vW, c; vec2 p=vW.xz; float big=fb(wp*.045+1.7), mid=fb(wp*.16+9.), fine=vn(wp*2.6), gr=vn(wp*9.); vec2 oe=abs(p)-uHalf; float out1=max(oe.x,oe.y);
        vec4 W=out1>0.?vec4(0.):texture2D(tW,(p+uHalf)/(2.*uHalf)); float plough=W.r, road=W.g, yard=W.a, rut=(1.-road)*4.+(fine-.5)*.3, steep=smoothstep(.93,.74,vNy);
        ${LOOK[id]}
        c*=mix(1.,.6,pow(W.b,2.2)); ${id === 'station' ? '' : 'c*=out1>0.?mix(.62,.8,smoothstep(3.,14.,out1)):mix(1.,.72,smoothstep(-2.2,0.,out1));'}
        ${kinds.length ? 'T=land(p);' : ''}
        ${kinds.includes(1) ? `{ float a=smoothstep(-.5,.45,T.x); float rp=sin(p.x*2.6+p.y*1.1+vn(wp*.6)*7.); vec3 sd=mix(${id === 'glass' ? 'vec3(.70,.43,.33),vec3(.92,.66,.48)' : 'vec3(.74,.50,.24),vec3(.92,.70,.39)'},.5+.35*rp+.3*(mid-.5)); sd*=.93+.12*gr; c*=1.-.3*smoothstep(-.9,-.1,T.x)*(1.-a); c=mix(c,sd*${id === 'glass' ? '1.0' : '1.12'},a); K*=1.-a; gl*=1.-a; }` : ''}
        ${kinds.includes(2) ? `{ float a=smoothstep(-.28,.22,T.y); float pud=smoothstep(.42,.56,fb(wp*.55+3.)); vec3 md=mix(${id === 'hollow' ? 'vec3(.13,.03,.13),vec3(.045,.012,.06)' : 'vec3(.15,.083,.036),vec3(.055,.034,.018)'},pud)*(.8+.4*fine); c=mix(c,md,a); c=mix(c,${id === 'hollow' ? 'vec3(.42,.16,.42)' : 'vec3(.33,.22,.11)'},smoothstep(.34,.05,abs(T.y-.12))*.55); K=mix(K,mix(.62,.97,pud),a); gl*=1.-a; metal*=1.-a; }` : ''}
        ${kinds.includes(3) ? (id === 'station'
          ? '{ float a=smoothstep(-.14,.1,T.z); float sw=fb(wp*.5+vec3(uTime*.04,0.,fb(wp*.9)*1.6)); vec3 co=mix(vec3(.0,.17,.24),vec3(.02,.44,.47),smoothstep(.3,.62,sw)); co=mix(co,vec3(.45,.85,.82),smoothstep(.025,.0,abs(sw-.5))*.5+smoothstep(.13,.02,abs(T.z-.1))*.9); c=mix(c,co,a*.9); K=mix(K,.97,a); metal*=1.-a; gl=mix(gl,.10,a); }'
          : '{ float a=smoothstep(-.16,.14,T.z); float k1=crack(p*.34+mid*.6), k2=crack(p*.95+7.); vec3 ic=mix(vec3(.16,.42,.58),vec3(.36,.66,.80),fb(wp*.3+5.)); ic=mix(ic,vec3(.92,.98,1.),smoothstep(.035,.0,k1)*.85+smoothstep(.03,.0,k2)*.35); c=mix(c,ic,a); c=mix(c,vec3(.97,.99,1.),smoothstep(.3,.05,abs(T.z+.12))*.6); K=mix(K,.95,a); }') : ''}
        ${kinds.includes(4) ? `{ float a=smoothstep(-.2,.18,T.w); vec2 q=p*.62+vn(wp*.7)*.8; float k1=crack(q); float hot=smoothstep(.13,.0,k1); vec3 cr=mix(vec3(.05,.03,.028),vec3(.14,.07,.05),fine); c=mix(c,cr,a); c*=1.-.5*smoothstep(-.8,-.1,T.w)*(1.-a); K=mix(K,.3,a); metal*=1.-a; gl*=1.-a; float fl=.75+.35*sin(uTime*1.1+mid*14.); LV=(hot*fl+.025+.05*fb(wp*.8+uTime*.08)+.45*smoothstep(.26,.03,abs(T.w-.12)))*a; }` : ''}
        diffuseColor.rgb=(c*c*(3.-2.*c)*.25+c*.42)*${GAIN[id].toFixed(2)};`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.14,K);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metal;')
      .replace('#include <normal_fragment_maps>', detail ? '#include <normal_fragment_maps>\n{ vec3 q0=vec3(vW.x,0.,vW.z); float e=.12; float h0=gBump(q0,T),hx=gBump(q0+vec3(e,0,0),' + (kinds.length ? 'land(p+vec2(e,0.))' : 'T') + '),hz=gBump(q0+vec3(0,0,e),' + (kinds.length ? 'land(p+vec2(0.,e))' : 'T') + '); normal=normalize(normal+(viewMatrix*vec4(vec3(h0-hx,0.,h0-hz)*1.6,0.)).xyz); }' : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=' + (id === 'station' ? 'mix(cC,vec3(.1,.75,.7),step(0.,T.z))' : 'cC') + '*gl*(1.+.35*sin(uTime*1.3+vW.x*.3+vW.z*.2)); totalEmissiveRadiance+=mix(vec3(1.,.13,.01),vec3(1.,.55,.12),clamp(LV,0.,1.))*LV*1.7;')
      .replace('float K=0.,', 'float LV=0.,K=0.,');
  };
  mat.customProgramCacheKey = () => ['ground', id, detail, kinds].join(); return mat;
}

/* ── Land shape ────────────────────────────────────────────── */
/** Height outside the playable square. The camera looks in from +z, so that side stays low enough never to hide the edge. */
const height = (id: BiomeId, x: number, z: number, half: number) => {
  const e = Math.max(Math.abs(x), Math.abs(z)) - half; if (e <= 0) return 0; if (id === 'station') return e > HULL + 0.01 ? -16 : 0;
  const n = noise2(x * 0.09 + 5, z * 0.09) * 0.7 + noise2(x * 0.25, z * 0.25) * 0.3, m = noise2(x * 0.035 + 40, z * 0.035); const bank = clamp(e / 1.4); let y: number;
  if (id === 'farm') y = bank * (1.3 + n * 0.7) + clamp((e - 2) / 40) * 11 * (0.35 + m) + n * clamp(e / 12) * 1.6;
  else if (id === 'jungle') y = bank * (2 + n * 3) + clamp(e / 25) * 9 * (0.4 + m) + n * 2;
  else { const step = id === 'mesa' ? 2.4 : id === 'tundra' ? 2 : id === 'foundry' ? 1.6 : 1.8, raw = clamp(e / 2.6) * (2.4 + n * 6) + Math.min(14, e * 0.26) * (0.35 + n); y = Math.round(raw / step) * step * 0.78 + raw * 0.22; if (id === 'hollow' || id === 'glass') y += (hash2(Math.round(x), Math.round(z)) - 0.4) * Math.min(3.4, e * 0.5); y = Math.max(y, bank * 1.5); }
  const s = z - half; return s > 0 ? Math.min(y, 0.55 + s * (0.42 + n * 0.18)) : y;
};
function groundGeo(id: BiomeId, half: number) {
  const outs = id === 'station' ? [0, HULL, HULL + 0.02] : [0, 0.5, 1.3, 2.4, 3.8, 5.5]; if (id !== 'station') for (let e = 8; e < OUT; e += e < 40 ? 2.8 : 6) outs.push(e); if (id !== 'station') outs.push(OUT);
  const inner = Math.round((half * 2) / 4), line = [...outs.slice().reverse().map((e) => -half - e), ...Array.from({ length: inner - 1 }, (_, i) => -half + ((i + 1) / inner) * half * 2), ...outs.map((e) => half + e)]; const n = line.length, pos = new Float32Array(n * n * 3), idx: number[] = [];
  line.forEach((z, j) => line.forEach((x, i) => { const e = Math.max(Math.abs(x), Math.abs(z)) - half, j2 = e > 6 && id !== 'station' ? 1.1 : 0, X = x + (hash2(i, j) - 0.5) * j2, Z = z + (hash2(j, i) - 0.5) * j2; pos.set([X, height(id, X, Z, half), Z], (j * n + i) * 3); if (i < n - 1 && j < n - 1) { const a = j * n + i; if ((i + j) % 2) idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); else idx.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; for (let k = 0; k < n * n; k++) if (Math.max(Math.abs(pos[k * 3]), Math.abs(pos[k * 3 + 2])) <= half + (id === 'station' ? HULL + 0.01 : 0.001)) N.setXYZ(k, 0, 1, 0); return g;
}
/** Stars, a nebula and the planet's limb, far below the station's deck. */
function space() {
  const m = new THREE.ShaderMaterial({ fog: false, depthWrite: false, toneMapped: false, uniforms: { uTime, uOff: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 vP; void main(){vP=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec2 uOff; ${NOISE}
      float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(vec3(p,2.7));p=p*2.03+7.;a*=.5;}return s;}
      float st(vec2 p,float k){vec2 c=floor(p*k);float h=h31(vec3(c,5.));vec2 o=vec2(h31(vec3(c,9.)),h31(vec3(c,13.)))*.6+.2;return step(.86,h)*smoothstep(.09,.0,length(fract(p*k)-o))*(.35+.65*fract(h*91.))*(.75+.25*sin(uTime*2.+h*400.));}
      void main(){vec2 p=vP+uOff; vec3 c=vec3(.004,.007,.016); float n=fb(p*.011); c+=vec3(.035,.055,.13)*smoothstep(.42,.8,n)+vec3(.10,.035,.09)*smoothstep(.55,.85,fb(p*.014+30.));
        c+=vec3(.85,.92,1.)*(st(p,.3)*.8+st(p+40.,.62)*.45+st(p+90.,.13)*.9);
        float R=230.; float d=length(p-vec2(185.,125.)); float lit=smoothstep(-.35,.95,dot(normalize(p-vec2(185.,125.)),normalize(vec2(-.6,-.8)))); float in1=smoothstep(R*.62+.6,R*.62-.6,d); vec2 q=p*.03; float cl=fb(q*1.3+fb(q*2.)*1.6+uTime*.004); vec3 pl=mix(vec3(.02,.075,.16),vec3(.10,.17,.12),smoothstep(.5,.56,fb(q+20.))); pl=mix(pl,vec3(.62,.70,.78),smoothstep(.5,.72,cl)*.8); pl*=.06+lit*smoothstep(0.,R*.62,d)*.85; pl+=vec3(.12,.35,.7)*pow(clamp(d/(R*.62),0.,1.),14.)*lit; c=mix(c,pl,in1); c+=vec3(.10,.32,.75)*exp(-max(0.,d-R*.62)*.14)*(1.-in1)*lit*.8;
        gl_FragColor=vec4(c,1.);}` });
  const g = new THREE.PlaneGeometry(1100, 1100); g.rotateX(-Math.PI / 2); const o = new THREE.Mesh(g, m); o.position.y = -70; o.renderOrder = -1; o.frustumCulled = false; return o;
}

/** Ground, buildings, obstacles and dressing for one map. Collision lives in map.solids; nothing here changes it. */
export class Scenery {
  group = new THREE.Group(); private mat = creatureMaterial(0.16); private depth = animDepth(); private batches = new Map<string, Batch>(); private ground: THREE.Mesh; private tex: THREE.Texture[]; private sky: ReturnType<typeof space> | null = null;
  /** Where each standing building sits in its batch. */
  private slot = new Map<Solid, { b: Batch; i: number }>(); private wrecks = new Map<string, { b: Batch; at: Solid[] }>(); private mills: { s: Solid; i: number }[] = []; private t = 0;
  constructor(public map: GameMap, detail: boolean) {
    const { half, biome: id } = map, r = new RNG(map.seed + 99); this.tex = [terrainTex(map), wearTex(map)]; this.ground = new THREE.Mesh(groundGeo(id, half), groundMaterial(map, detail, this.tex[0], this.tex[1])); this.ground.receiveShadow = true; this.group.add(this.ground);
    const todo = new Map<string, { id: string; v: number; at: (number | Solid)[][] }>(); const put = (pid: string, v: number, x: number, y: number, z: number, ry: number, s = 1, sy = s, tilt = 0, solid?: Solid) => { v %= variants(id, pid); const key = pid + v; let e = todo.get(key); if (!e) todo.set(key, (e = { id: pid, v, at: [] })); e.at.push(solid ? [x, y, z, ry, s, sy, tilt, solid] : [x, y, z, ry, s, sy, tilt]); };
    for (const s of map.solids) { const ry = s.kind === 'struct' ? -s.rot * Math.PI / 2 : s.kind === 'fence' ? s.rot * Math.PI / 2 : s.rot; put(s.id, s.v, s.x, 0, s.z, ry, 1, 1, 0, s.kind === 'struct' ? s : undefined); if (s.id === 'W' && id === 'farm') this.mills.push({ s, i: this.mills.length }); }
    for (const d of map.decor) { /* one crop per field */ const i = clamp(Math.floor((d.x + half) / TILE), 0, map.n - 1), j = clamp(Math.floor((d.z + half) / TILE), 0, map.n - 1); if (map.terrain[j * map.n + i] > 1) continue; put(d.id, d.id === 'crop' ? Math.floor(i / 14) + Math.floor(j / 14) * 2 : d.v, d.x, 0, d.z, d.rot, d.s); }
    this.outskirts(put, r);
    for (const [key, e] of todo) { const b = this.batch(key, e.id, e.v, e.at.length); e.at.forEach((a, i) => { place(b, a[0] as number, a[1] as number, a[2] as number, a[3] as number, a[4] as number, a[5] as number, a[4] as number, a[6] as number); if (a[7]) this.slot.set(a[7] as Solid, { b, i }); }); b.flush(); b.mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage); }
    if (this.mills.length) { this.batch('blades', 'W-blades', 0, this.mills.length); this.spin(); }
    if (id === 'station') { this.sky = space(); this.group.add(this.sky); }
  }
  private batch(key: string, pid: string, v: number, cap: number) { const b = new Batch(prop(this.map.biome, pid, v), cap, this.mat, this.depth); if (pid === 'clutter' || pid === 'crop') b.mesh.castShadow = false; this.batches.set(key, b); this.group.add(b.mesh); return b; }
  /** Dressing on the land outside, from the same models so it adds no draw calls. The near side gets only low pieces. */
  private outskirts(put: (id: string, v: number, x: number, y: number, z: number, ry: number, s?: number, sy?: number, tilt?: number) => void, r: RNG) {
    const { half, biome: id } = this.map;
    if (id === 'station') { const n = Math.round((half * 2) / 8); for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const u = -half + (i + 0.5) * 8, d = half + 1.0; put('rim', 0, f === 0 ? u : f === 1 ? d : f === 2 ? u : -d, 0, f === 0 ? d : f === 1 ? u : f === 2 ? -d : u, (f * Math.PI) / 2 + Math.PI); if (i % 5 === 2) put('truss', 0, f === 0 ? u : f === 1 ? half + 1 : f === 2 ? u : -half - 1, -4.5 - (i % 2) * 3, f === 0 ? half + 1 : f === 1 ? u : f === 2 ? -half - 1 : u, (f * Math.PI) / 2); } return; }
    const wood = id === 'farm' || id === 'jungle' || id === 'tundra', count = Math.round(half * (wood ? 2.7 : 2)); for (let i = 0; i < count; i++) {
      const f = r.int(0, 3), u = r.range(-half - 20, half + 20), d = half + (f === 0 ? r.range(4, 34) : r.range(2.5, wood ? 46 : 34)), x = f === 0 ? u : f === 1 ? d : f === 2 ? u : -d, z = f === 0 ? d : f === 1 ? u : f === 2 ? -d : u, y = height(id, x, z, half); const tree = r.chance(wood ? 0.78 : 0.3) && (f !== 0 || d > half + 14);
      if (tree) { const s = r.range(1, wood ? 1.7 : 1.4); put('tree', r.int(0, 3), x, y - 0.25, z, r.range(0, TAU), s, s * r.range(0.9, 1.15)); } else { const s = f === 0 ? r.range(0.6, 1.1) : r.range(0.9, 2.4); put('rock', r.int(0, 3), x, y - 0.35 * s, z, r.range(0, TAU), s, s * r.range(0.8, id === 'glass' || id === 'hollow' ? 1.9 : 1.2), r.range(-0.12, 0.12)); }
    }
    // The near side can't rise, so a kerb of low stones marks where the ground ends.
    if (id !== 'farm') for (let u = -half + 1; u < half; u += r.range(1.9, 3.4)) { const s = r.range(0.42, 0.72), z = half + 1.5 + r.range(0, 0.7); put('rock', r.int(0, 2), u, height(id, u, z, half) - 0.3, z, r.range(0, TAU), s, s * 0.9); }
    if (id === 'farm') for (let f = 0; f < 4; f++) for (let u = -half + 2; u < half; u += 4) if (hash2(u, f) > 0.12) { const d = half + 1.7, x = f === 0 ? u : f === 1 ? d : f === 2 ? u : -d, z = f === 0 ? d : f === 1 ? u : f === 2 ? -d : u; put('fence', 0, x, height(id, x, z, half) - 0.12, z, (f % 2) * Math.PI / 2); }
  }
  private spin() { const b = this.batches.get('blades')!; for (const { s } of this.mills) { const a = -s.rot * Math.PI / 2; P.set(s.x + Math.sin(a) * 0.62, 5.25, s.z + Math.cos(a) * 0.62); E.set(0, a, this.t * 0.55, 'YXZ'); Q.setFromEuler(E); S.setScalar(1); M.compose(P, Q, S); b.add(M); } E.order = 'XYZ'; b.flush(); }
  /** Per frame. focus = camera focus on the ground. */
  update(dt: number, focusX: number, focusZ: number): void {
    this.t += dt; if (this.mills.length) this.spin();
    if (this.sky) { this.sky.position.x = focusX; this.sky.position.z = focusZ; (this.sky.material.uniforms.uOff.value as THREE.Vector2).set(focusX * 0.12, focusZ * 0.12); }
  }
  /** A building was destroyed: swap it for a burnt, flattened ruin with the same footprint. */
  ruin(s: Solid): void {
    const at = this.slot.get(s); if (!at) return; this.slot.delete(s); at.b.mesh.setMatrixAt(at.i, M.makeScale(0, 0, 0)); at.b.mesh.instanceMatrix.needsUpdate = true; if (this.mills.some((m) => m.s === s)) { this.mills = this.mills.filter((m) => m.s !== s); this.spin(); }
    let w = this.wrecks.get(s.id); if (!w) this.wrecks.set(s.id, (w = { b: this.batch('ruin' + s.id, s.id + '-ruin', 0, this.map.solids.filter((o) => o.id === s.id).length), at: [] })); w.at.push(s); for (const o of w.at) place(w.b, o.x, 0, o.z, -o.rot * Math.PI / 2); w.b.flush();
  }
  dispose(): void { for (const b of this.batches.values()) b.dispose(); for (const t of this.tex) t.dispose(); this.ground.geometry.dispose(); (this.ground.material as THREE.Material).dispose(); if (this.sky) { this.sky.geometry.dispose(); this.sky.material.dispose(); } this.mat.dispose(); this.depth.dispose(); }
}
