const SUFFIX = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc']

/** 1234 → "1.23K"; past decillions, "4.56e40". */
export function num(n: number, sci = false): string {
  if (!isFinite(n)) return '∞'
  if (n < 0) return '-' + num(-n, sci)
  if (n < 10) return n < 0.005 ? '0' : trim(n.toFixed(n < 1 ? 2 : 1))
  if (n < 1000) return String(Math.floor(n))
  let e = Math.floor(Math.log10(n))
  let tier = Math.floor(e / 3)
  if (sci || tier >= SUFFIX.length) {
    let m = n / 10 ** e
    if (m >= 9.995) { m /= 10; e++ }
    return `${m.toFixed(2)}e${e}`
  }
  let m = n / 1000 ** tier
  if (m >= 999.5 && tier + 1 < SUFFIX.length) { m /= 1000; tier++ }
  return (m < 10 ? m.toFixed(2) : m < 100 ? m.toFixed(1) : m.toFixed(0)) + SUFFIX[tier]
}

const trim = (s: string) => s.replace(/\.?0+$/, '')

/** Multiplier such as ×1.25. */
export const mult = (n: number) => '×' + (n < 100 ? trim(n.toFixed(2)) : num(n))

export const pct = (n: number) => `${Math.round(n * 100)}%`

/** Seconds as "3d 4h", "12m", "8s". */
export function time(s: number): string {
  if (!isFinite(s)) return 'a very long time'
  s = Math.max(0, Math.round(s))
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return m < 10 && s % 60 ? `${m}m ${s % 60}s` : `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`
  const d = Math.floor(h / 24)
  if (d < 730) return d < 30 && h % 24 ? `${d}d ${h % 24}h` : `${d}d`
  return `${Math.round(d / 365)} years`
}
