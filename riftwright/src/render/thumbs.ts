import * as THREE from 'three';
import { CHASSIS } from '../data/parts';
import type { Gfx } from './gfx';
import { MechView, buildPart, palOf } from './mech';
import { CREATURES } from './creatures';
import { creatureMaterial, creatureGeo, Batch } from './units';
import { LEGS } from './partmodels';

const SIZE = 192; const PAINT = { a: '#d99a1e', b: '#4a4d52', c: '#ffb347' };
/** Renders part, chassis and alien portraits once and keeps them as images. */
export class Thumbs {
  private cache = new Map<string, string>(); private queue: string[] = []; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(24, 1, 0.1, 100); private rt = new THREE.WebGLRenderTarget(SIZE * 2, SIZE * 2, { samples: 4, colorSpace: THREE.SRGBColorSpace }); private cv = document.createElement('canvas'); private cmat = creatureMaterial(0.8); onReady: () => void = () => { };
  constructor(private gfx: Gfx) { this.cv.width = this.cv.height = SIZE * 2; const s = this.scene; s.environment = gfx.env('#c8b8a0', '#3a342e', '#fff0d0'); s.environmentIntensity = 0.45; const k = new THREE.DirectionalLight('#ffe6c0', 1.7); k.position.set(4, 6, 5); const r = new THREE.DirectionalLight('#8fc0ff', 1.3); r.position.set(-5, 3, -4); s.add(k, r, new THREE.AmbientLight('#8a8078', 0.35)); }
  /** Key is "arm:rivetgun", "chassis:rivet" or "alien:skitter". Returns '' until ready. */
  get(key: string) { const c = this.cache.get(key); if (c) return c; if (!this.queue.includes(key)) this.queue.push(key); return ''; }
  tick(n = 2) { let did = false; while (n-- > 0 && this.queue.length) { const k = this.queue.shift()!; if (!this.cache.has(k)) { this.cache.set(k, this.draw(k)); did = true; } } if (did) this.onReady(); }
  private draw(key: string) {
    const [type, id] = key.split(':'); let o: THREE.Object3D; let done = () => { }; let yaw = 0.7;
    if (type === 'alien') { if (!CREATURES[id]) return ''; const b = new Batch(creatureGeo(id), 1, this.cmat); b.add(new THREE.Matrix4()); b.flush(); b.mesh.receiveShadow = false; o = new THREE.Group(); o.add(b.mesh); b.mesh.geometry.computeBoundingBox(); done = () => b.dispose(); yaw = 0.6; }
    else if (type === 'chassis') { const v = new MechView({ chassis: id, parts: { legs: 'strider' }, paint: PAINT }); if (!CHASSIS[id].slots.some((s) => s.key === 'legs')) v.root.visible = true; v.update(0.016, 0, 0, 0, 0, 0); o = v.root; done = () => v.dispose(); yaw = 0.55; }
    else if (type === 'legs') { if (!LEGS[id]) return ''; const v = new MechView({ chassis: 'rivet', parts: { legs: id }, paint: PAINT }); v.update(0.016, 0, 0, 0, 0, 0); v.body.visible = false; o = v.root; done = () => v.dispose(); }
    else { const p = buildPart(type, id, palOf(PAINT), 1); o = p.group; yaw = type === 'back' ? 2.5 : type === 'arm' ? 0.95 : 0.6; done = () => { p.group.traverse((m) => (m as THREE.Mesh).geometry?.dispose()); p.mat.dispose(); }; }
    this.scene.add(o); o.updateMatrixWorld(true); const box = new THREE.Box3(); o.traverseVisible((m) => { const g = (m as THREE.Mesh).geometry; if (g) { g.computeBoundingBox(); box.union(g.boundingBox!.clone().applyMatrix4(m.matrixWorld)); } }); const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() * 0.5; const d = (r / Math.sin(0.21)) * 0.84; this.cam.position.set(c.x + Math.sin(yaw) * d * 0.92, c.y + d * 0.36, c.z + Math.cos(yaw) * d * 0.92); this.cam.lookAt(c);
    const R = this.gfx.r, a = R.autoClear, tm = R.toneMapping, cc = R.getClearColor(new THREE.Color()), ca = R.getClearAlpha(), pr = R.getRenderTarget(); R.setRenderTarget(this.rt); R.setClearColor(0, 0); R.autoClear = true; R.toneMapping = THREE.ACESFilmicToneMapping; R.clear(); R.render(this.scene, this.cam); const n = SIZE * 2, buf = new Uint8Array(n * n * 4); R.readRenderTargetPixels(this.rt, 0, 0, n, n, buf); R.setRenderTarget(pr); R.setClearColor(cc, ca); R.autoClear = a; R.toneMapping = tm; this.scene.remove(o); done();
    const g = this.cv.getContext('2d')!, im = g.createImageData(n, n); const enc = (v: number) => { const x = v / 255; return Math.min(255, Math.pow(Math.min(1, x * 1.12), 1 / 2.2) * 255); }; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = ((n - 1 - y) * n + x) * 4, j = (y * n + x) * 4; im.data[j] = enc(buf[i]); im.data[j + 1] = enc(buf[i + 1]); im.data[j + 2] = enc(buf[i + 2]); im.data[j + 3] = buf[i + 3]; } g.putImageData(im, 0, 0); return this.cv.toDataURL('image/webp', 0.9);
  }
}
