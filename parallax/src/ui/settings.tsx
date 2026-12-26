import { useState } from 'preact/hooks'
import { clear, decode, encode, store } from '../core/save'
import { app, redraw, show } from './app'
import * as I from './icons'
import { Button, Slider } from './kit'

export function Settings() {
  const s = app.game.s
  const set = s.settings
  const [code, setCode] = useState('')
  const [note, setNote] = useState('')
  const [sure, setSure] = useState(false)
  const change = () => {
    app.sound.volume(set.sound, set.music)
    app.host.gfx.quality = set.quality
    redraw()
  }
  const Toggle = ({ k, label, hint }: { k: 'calm' | 'sci'; label: string; hint: string }) => (
    <label class="toggle"><span><b>{label}</b><small>{hint}</small></span><input type="checkbox" checked={set[k]} onChange={() => { set[k] = !set[k]; change() }} /></label>
  )
  const elsewhere = 'Parallax is open in another tab. Close that one first.'
  const load = () => {
    if (!app.owner) return setNote(elsewhere)
    try {
      const next = decode(code)
      ;(app as any).erase()
      store(next)
      location.reload()
    } catch {
      setNote('That code does not work. Copy the whole of it, starting with PARALLAX1.')
    }
  }
  return (
    <div class="veil" onClick={() => show(null)}>
      <div class="modal" onClick={(e) => e.stopPropagation()}>
        <header class="tabs"><h2>Settings</h2><Button kind="quiet" label="Close" onClick={() => show(null)}><I.Close /></Button></header>
        <label class="field">Sounds<Slider label="Sounds" value={set.sound} onInput={(v) => { set.sound = v; app.sound.unlock(); change() }} /></label>
        <label class="field">Music<Slider label="Music" value={set.music} onInput={(v) => { set.music = v; app.sound.unlock(); change() }} /></label>
        <Toggle k="calm" label="Less motion" hint="No shaking or flashes" />
        <Toggle k="sci" label="Scientific numbers" hint="1.23e9 instead of 1.23B" />
        <label class="field">Picture
          <select value={String(set.quality)} onChange={(e) => { set.quality = +(e.target as HTMLSelectElement).value; change() }}>
            <option value="1">Sharp</option><option value="0.7">Balanced</option><option value="0.45">Fast, for older phones</option>
          </select>
        </label>
        <div class="sec">
          <h3>Your save</h3>
          <p class="note">Kept in this browser. Copy a code to move it to another device or keep it safe.</p>
          <div class="wrap">
            <Button onClick={async () => { const c = encode(s); try { await navigator.clipboard.writeText(c); setNote('Copied.') } catch { setCode(c); setNote('Copy the code below.') } }}>Copy my code</Button>
          </div>
          <textarea rows={2} aria-label="Save code" placeholder="Paste a code here to load it" value={code} onInput={(e) => setCode((e.target as HTMLTextAreaElement).value)} />
          {code && <Button onClick={load}>Load this code and replace my save</Button>}
          {note && <p class="note" role="status">{note}</p>}
          {!sure ? <Button kind="quiet" onClick={() => setSure(true)}>Start over</Button> : (
            <div class="card">
              <p>This erases everything, including every life and echo. It cannot be undone.</p>
              <div class="wrap">
                <Button kind="warn" onClick={() => { if (!app.owner) return setNote(elsewhere); (app as any).erase(); clear(); location.href = location.pathname + (app.dev ? '?dev' : '') }}>Erase and start over</Button>
                <Button onClick={() => setSure(false)}>Keep my save</Button>
              </div>
            </div>
          )}
        </div>
        <p class="note"><a href="/parallax">About Parallax</a>. Constellation figures from d3-celestial by Olaf Frohn.</p>
      </div>
    </div>
  )
}
