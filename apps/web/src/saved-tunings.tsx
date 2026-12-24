import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { BookmarkPlus, X } from 'lucide-react'
import { presets, type Preset, type Tuning } from './audio/effects'
import { keys, readTunings, type SavedTuning } from './audio/tunings'

const storageKey = 'voicechanger.tunings.v1'

export function SavedTunings({ active, preset, tuning, original, choose, compare }: {
  active: boolean, preset: Preset, tuning: Tuning, original: boolean,
  choose: (index: number, tuning: Tuning) => void, compare: () => void
}) {
  const [saved, setSaved] = useState<SavedTuning[]>([])
  const [temporary, setTemporary] = useState(false)
  const [name, setName] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const available = keys.filter(key => !saved.some(s => s.key === key))
  const duplicate = saved.some(s => s.name.toLowerCase() === name.trim().toLowerCase())

  useEffect(() => {
    try { setSaved(readTunings(localStorage.getItem(storageKey))) } catch { setTemporary(true) }
  }, [])

  function update(next: SavedTuning[]) {
    setSaved(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      setTemporary(false)
    } catch { setTemporary(true) }
  }

  function apply(s: SavedTuning) {
    choose(presets.findIndex(p => p.id === s.voice), s.tuning)
  }

  const shortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.shiftKey || event.isComposing || document.querySelector('dialog[open]')) return
    if (event.target instanceof HTMLElement && (event.target.isContentEditable ||
      event.target.matches('textarea, select, input:not([type=range])'))) return
    if (event.key.toLowerCase() === 'o') return compare()
    const selected = saved.find(s => s.key === Number(event.key))
    if (selected) apply(selected)
  })
  useEffect(() => {
    if (!active) return
    const onKey = (event: KeyboardEvent) => shortcut(event)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])

  return <div className="library">
    <button className="save-tuning" disabled={!available.length} onClick={() => {
      setName('')
      dialog.current?.showModal()
    }}><BookmarkPlus />Save tuning</button>
    {!!saved.length && <div className="saved" role="group" aria-label="Saved tunings">
      {saved.map(s => {
        const current = !original && s.voice === preset.id && s.tuning.pitch === tuning.pitch &&
          s.tuning.mix === tuning.mix && s.tuning.volume === tuning.volume
        return <div className="snapshot" key={s.key}>
          <button aria-label={'Apply ' + s.name} aria-keyshortcuts={String(s.key)}
            aria-pressed={current} onClick={() => apply(s)}>
            <kbd>{s.key}</kbd><img src={'/art/' + s.voice + '.webp'} alt="" /><span>{s.name}</span>
          </button>
          <button className="icon" aria-label={'Remove tuning ' + s.name}
            onClick={() => update(saved.filter(other => other.key !== s.key))}><X /></button>
        </div>
      })}
    </div>}
    {!available.length && <p>Remove a tuning to free a shortcut.</p>}
    {temporary && <p role="status">Browser storage unavailable. Changes last until you reload.</p>}
    <dialog ref={dialog} aria-labelledby="save-heading">
      <section>
        <button className="icon close" aria-label="Close" onClick={() => dialog.current?.close()}><X /></button>
        <h2 id="save-heading">Save tuning</h2>
        <p>{preset.name} · Pitch {tuning.pitch} st · Mix {tuning.mix}% · Volume {tuning.volume}%</p>
        <form onSubmit={event => {
          event.preventDefault()
          if (!name.trim() || duplicate) return
          const key = Number(new FormData(event.currentTarget).get('key'))
          if (!available.includes(key)) return
          update([...saved, { key, name: name.trim(), voice: preset.id, tuning }].sort((a, b) => a.key - b.key))
          dialog.current?.close()
        }}>
          <div className="fields">
            <label>Tuning name<input autoFocus required maxLength={32} value={name}
              placeholder={preset.name + ' remix'} onChange={event => setName(event.target.value)} /></label>
            <label>Shortcut<select name="key">{available.map(key => <option key={key}>{key}</option>)}</select></label>
          </div>
          {duplicate && <p role="alert">Choose a different name.</p>}
          <p>Press the number in Voice studio to apply these settings to any clip.
            Only the name, shortcut and settings are saved in this browser.</p>
          <button className="windows" disabled={!name.trim() || duplicate}>Save</button>
        </form>
      </section>
    </dialog>
  </div>
}
