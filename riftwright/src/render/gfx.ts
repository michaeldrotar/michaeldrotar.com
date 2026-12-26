import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export type Quality = 'low' | 'medium' | 'high';
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: 0.42 }, uHurt: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) }, uSat: { value: 1.06 } },
  vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uVig,uHurt,uSat;uniform vec3 uTint;varying vec2 vUv;
    void main(){vec4 c=texture2D(tDiffuse,vUv);vec2 q=vUv-.5;float d=dot(q,q);float l=dot(c.rgb,vec3(.3,.59,.11));c.rgb=mix(vec3(l),c.rgb,uSat*(1.-uHurt*.35));
    c.rgb=(c.rgb-.5)*1.05+.5;c.rgb*=mix(vec3(1.),uTint,.5);c.rgb*=1.-smoothstep(.1,.62,d)*uVig;c.rgb=mix(c.rgb,vec3(.75,.1,.05),smoothstep(.12,.5,d)*uHurt*.55);
    float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);c.rgb+=(n-.5)/200.;gl_FragColor=vec4(c.rgb,1.);}`,
};
/** One renderer for the whole game; views hand it a scene and a camera. */
export class Gfx {
  r: THREE.WebGLRenderer; quality: Quality = 'high'; private comp!: EffectComposer; private pass!: RenderPass; bloom!: UnrealBloomPass; grade!: ShaderPass; w = 1; h = 1; pm: THREE.PMREMGenerator; private slow = 0; scale = 1; auto = true; private busy = false;
  constructor(public canvas: HTMLCanvasElement) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.info.autoReset = false; this.pm = new THREE.PMREMGenerator(this.r); this.make(); this.resize();
    addEventListener('resize', () => this.resize());
  }
  private make() {
    this.comp?.dispose(); const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.quality === 'low' ? 0 : 4 }); this.comp = new EffectComposer(this.r, rt); this.pass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera()); this.comp.addPass(this.pass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.3, 0.5, 1.05); this.bloom.enabled = this.quality !== 'low'; this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass()); this.grade = new ShaderPass(GRADE); this.comp.addPass(this.grade);
  }
  setQuality(q: Quality) { if (q === this.quality) return; this.quality = q; this.r.shadowMap.enabled = q !== 'low'; this.make(); this.resize(); }
  resize() { this.w = innerWidth; this.h = innerHeight; const pr = Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : this.quality === 'medium' || !this.busy ? 1.5 : 1.25) * (this.busy ? this.scale : 1); this.r.setPixelRatio(pr); this.r.setSize(this.w, this.h, false); this.comp.setPixelRatio(pr); this.comp.setSize(this.w, this.h); }
  /** Menus draw one mech, so even low quality can afford a sharp picture there. */
  work(busy: boolean) { if (busy !== this.busy) { this.busy = busy; this.resize(); } }
  /** Lowers internal resolution when frames run long, so combat stays responsive. */
  pace(ms: number) { if (!this.auto || document.hidden) return; this.slow = this.slow * 0.97 + (ms > 21 ? 1 : 0) * 0.03; if (this.slow > 0.6 && this.scale > 0.6) { this.scale = Math.max(0.6, this.scale - 0.15); this.slow = 0; this.resize(); } }
  render(scene: THREE.Scene, cam: THREE.PerspectiveCamera, dt: number) { const a = this.w / this.h; if (Math.abs(cam.aspect - a) > 1e-3) { cam.aspect = a; cam.updateProjectionMatrix(); } this.pass.scene = scene; this.pass.camera = cam; this.r.info.reset(); this.comp.render(dt); }
  /** Small gradient sky used for reflections on metal. */
  env(sky: string, ground: string, sun: string): THREE.Texture {
    const s = new THREE.Scene(); const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(sky) }, b: { value: new THREE.Color(ground) }, c: { value: new THREE.Color(sun) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b,c;void main(){vec3 d=normalize(p);vec3 k=mix(b*.5,a*1.15,smoothstep(-.15,.45,d.y));k+=c*5.*smoothstep(.93,.985,dot(d,normalize(vec3(.45,.7,.55))));k+=c*1.3*smoothstep(.8,1.,dot(d,normalize(vec3(-.7,.35,-.5))));gl_FragColor=vec4(k,1.);}' });
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m)); const t = this.pm.fromScene(s, 0.02).texture; m.dispose(); return t;
  }
}
