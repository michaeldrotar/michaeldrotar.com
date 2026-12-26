import { RNG, hash } from '../core/util';
import type { BiomeId } from '../data/maps';
import { BIOMES } from '../data/maps';

const W = 480, H = 170;
const poly = (...p: number[]) => { let d = ''; for (let i = 0; i < p.length; i += 2) d += `${i ? 'L' : 'M'}${p[i].toFixed(1)} ${p[i + 1].toFixed(1)}`; return d + 'Z'; };
const box = (x: number, y: number, w: number, h: number) => poly(x, y, x + w, y, x + w, y + h, x, y + h);
const ridge = (r: RNG, y: number, amp: number, step: number) => { const p = [0, H]; for (let x = 0; x <= W; x += step) p.push(x, y - r.next() * amp); p.push(W, H); return poly(...p); };
const spike = (x: number, y: number, w: number, h: number, lean = 0) => poly(x - w, y, x + lean, y - h, x + w, y);
/** What stands on the horizon of each place, as one dark outline, and what is lit up in it. */
const SHAPES: Record<BiomeId, (r: RNG) => [string, string]> = {
  farm: () => [box(70, 92, 64, 40) + poly(64, 94, 74, 74, 102, 62, 130, 74, 140, 94) + box(150, 70, 18, 60) + poly(150, 71, 159, 58, 168, 71) + poly(226, 132, 231, 72, 235, 72, 240, 132) + poly(231, 70, 206, 58, 208, 54, 235, 70) + poly(235, 70, 260, 84, 258, 88, 231, 72) + poly(231, 72, 246, 46, 250, 48, 236, 72) + poly(233, 70, 219, 96, 215, 93, 231, 70) + Array.from({ length: 13 }, (_, i) => box(268 + i * 17, 118, 3, 14)).join('') + box(262, 121, 218, 2.5) + box(262, 127, 218, 2.5), box(95, 106, 14, 26) + box(97, 78, 10, 8)],
  mesa: () => [poly(20, 134, 34, 78, 96, 74, 116, 134) + poly(128, 134, 138, 98, 172, 96, 186, 134) + poly(360, 134, 372, 60, 446, 64, 470, 134) + box(246, 104, 46, 28) + poly(240, 106, 269, 88, 298, 106) + box(312, 84, 26, 20) + poly(309, 85, 325, 74, 341, 85) + box(314, 104, 3, 28) + box(333, 104, 3, 28), box(262, 112, 8, 8) + box(276, 112, 8, 8)],
  jungle: (r) => [Array.from({ length: 12 }, (_, i) => { const x = i * 42 + r.range(-8, 8), h = r.range(48, 88); return box(x - 2, 134 - h, 4, h) + poly(x - 26, 134 - h + 14, x - 12, 134 - h - 7, x, 134 - h - 2, x + 14, 134 - h - 9, x + 27, 134 - h + 13, x + 6, 134 - h + 5, x - 4, 134 - h + 6); }).join('') + poly(176, 134, 204, 96, 232, 134) + poly(238, 134, 260, 104, 282, 134), poly(198, 134, 204, 112, 210, 134) + poly(256, 134, 260, 116, 264, 134)],
  tundra: (r) => [Array.from({ length: 15 }, (_, i) => { const x = i < 7 ? i * 22 + r.range(-5, 5) : 300 + (i - 7) * 24 + r.range(-5, 5), h = r.range(26, 52); return spike(x, 134, 10, h) + spike(x, 134 - h * 0.4, 7, h * 0.8); }).join('') + poly(176, 134, 188, 106, 268, 106, 280, 134) + box(222, 78, 3, 28) + box(214, 82, 19, 2.5), box(196, 113, 24, 5) + box(236, 113, 24, 5)],
  foundry: () => [box(60, 90, 90, 44) + box(76, 44, 14, 50) + box(104, 58, 12, 36) + poly(164, 134, 172, 80, 206, 80, 214, 134) + box(230, 100, 120, 34) + box(250, 34, 16, 70) + box(286, 52, 12, 50) + poly(300, 100, 330, 80, 330, 100, 360, 80, 360, 134, 300, 134) + box(388, 66, 50, 68), box(74, 104, 58, 8) + poly(178, 88, 200, 88, 203, 108, 175, 108) + box(250, 34, 16, 3) + box(76, 44, 14, 3) + box(398, 84, 30, 6)],
  station: () => [box(60, 84, 360, 7) + box(120, 62, 70, 50) + box(214, 46, 52, 82) + box(288, 66, 60, 44) + box(28, 60, 52, 20) + box(28, 95, 52, 20) + box(396, 60, 56, 20) + box(396, 95, 56, 20) + box(238, 14, 4, 34) + poly(226, 20, 240, 32, 254, 20), box(128, 74, 54, 4) + box(224, 58, 32, 5) + box(224, 72, 32, 5) + box(298, 80, 40, 4)],
  glass: (r) => [Array.from({ length: 16 }, (_, i) => { const x = i * 31 + r.range(-10, 10), h = r.range(30, 96); return spike(x, 136, r.range(8, 15), h, r.range(-14, 14)); }).join(''), Array.from({ length: 5 }, (_, i) => spike(50 + i * 94, 134, 3, 46, 5)).join('')],
  hollow: () => [poly(0, 0, 90, 0, 60, 60, 74, 134, 0, 134) + poly(480, 0, 392, 0, 424, 58, 404, 134, 480, 134) + spike(150, 136, 16, 74, 22) + spike(338, 136, 18, 86, -26) + spike(196, 136, 9, 34, 9) + spike(290, 136, 10, 42, -10) + spike(214, 0, 10, -36) + spike(270, 0, 8, -26), ''],
};
/** A small painted view of a front, in the colors of its own ground and sky. */
export function Vista({ biome, locked }: { biome: BiomeId; locked?: boolean }) {
  const p = BIOMES[biome].pal, r = new RNG(hash(biome)), [dark, lit] = SHAPES[biome](r); const space = biome === 'station', id = 'v-' + biome, sky = biome === 'hollow' || space || biome === 'foundry';
  return <svg class={'vista ' + (locked ? 'locked' : '')} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color={space ? '#0b1018' : p.sky} /><stop offset=".78" stop-color={space ? p.sky : p.fog} /></linearGradient><radialGradient id={id + 's'}><stop offset="0" stop-color={p.sun} /><stop offset="1" stop-color={p.sun} stop-opacity="0" /></radialGradient><radialGradient id={id + 'r'}><stop offset="0" stop-color="#fff" /><stop offset=".25" stop-color="#d9a6ff" /><stop offset="1" stop-color="#8a3cff" stop-opacity="0" /></radialGradient></defs>
    <rect width={W} height={H} fill={`url(#${id})`} />{space && Array.from({ length: 60 }, (_, i) => <circle key={i} cx={r.range(0, W)} cy={r.range(0, 120)} r={r.range(0.4, 1.3)} fill="#fff" opacity={r.range(0.3, 0.9)} />)}
    <circle cx={sky ? 240 : 330} cy={sky ? 96 : 58} r={sky ? 120 : 74} fill={`url(#${id}s)`} opacity={sky ? 0.35 : 0.9} />
    <path d={ridge(r, 112, 34, 40)} fill={p.rock2} opacity=".55" /><path d={ridge(r, 126, 20, 26)} fill={p.rock} opacity=".8" />
    <ellipse cx={biome === 'hollow' ? 240 : 412} cy={biome === 'hollow' ? 78 : 92} rx={biome === 'hollow' ? 30 : 13} ry={biome === 'hollow' ? 66 : 40} fill={`url(#${id}r)`} />
    <path d={dark} fill="#17130f" opacity=".92" /><path d={lit} fill={p.accent} /><path d={ridge(r, 138, 8, 22)} fill={p.ground} /><path d={ridge(r, 154, 7, 30)} fill="#17130f" opacity=".6" />
  </svg>;
}
