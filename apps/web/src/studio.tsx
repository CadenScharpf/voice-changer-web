import { useRef, useState, type CSSProperties } from 'react'
import {
  ArrowUpFromLine, AudioLines, Check, ChevronLeft, ChevronRight, Download, FileAudio,
  LoaderCircle, Mic, Pause, Play, Repeat, RotateCcw, Shuffle, SlidersHorizontal,
  Square, X,
} from 'lucide-react'
import { defaults, presets, RATE } from './audio/effects'
import { useStudio } from './audio/use-studio'
import { Artwork } from './artwork'

function time(value: number) {
  return '0:' + String(Math.floor(value)).padStart(2, '0')
}

export function Slider({ label, value, min = 0, max, unit, onChange }: {
  label: string, value: number, min?: number, max: number, unit: string, onChange: (v: number) => void
}) {
  return <label className="slider">
    <span>{label}<output>{value > 0 && min < 0 ? '+' : ''}{value}{unit}</output></span>
    <input type="range" aria-label={label} min={min} max={max} value={value}
      onChange={e => onChange(e.target.valueAsNumber)}
      style={{ '--fill': ((value - min) / (max - min) * 100) + '%' } as CSSProperties} />
  </label>
}

export function Notice({ message, dismiss }: { message: string, dismiss: () => void }) {
  return message ? <div className="notice" role="alert">{message}
    <button className="icon" aria-label="Dismiss" onClick={dismiss}><X /></button>
  </div> : null
}

export function Studio({ active }: { active: boolean }) {
  const studio = useStudio(active)
  const { preset, choose, clip, position, playing, toggle, tuning, setTuning, original,
    setOriginal, ready, recording, recorder, loading, loop, setLoop } = studio
  const index = presets.indexOf(preset)
  const file = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const duration = clip ? clip.samples.length / RATE : 8
  const display = original ? { name: 'Original', id: 'natural', detail: 'Your clip without any voice effects.' } : preset

  return <div hidden={!active}>
    <section className={'hero ' + display.id + (dragging ? ' dragging' : '')}
      aria-label="Audio preview"
      onDragOver={e => { e.preventDefault(); if (!recording) setDragging(true) }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false) }}
      onDrop={e => {
        e.preventDefault()
        setDragging(false)
        if (e.dataTransfer.files[0] && !recording) void studio.upload(e.dataTransfer.files[0])
      }}>
      <Artwork id={display.id} playing={playing} />
      <div className="console">
        <div className="effect-heading">
          <h1 aria-live="polite">{display.name}</h1>
          <div className="arrows">
            <button className="icon" aria-label="Previous effect" onClick={() => choose(index - 1)}><ChevronLeft /></button>
            <button className="icon" aria-label="Next effect" onClick={() => choose(index + 1)}><ChevronRight /></button>
          </div>
        </div>
        <p className="detail">{display.detail}</p>
        {recording ? <div className="capture">
          <div role="status"><Mic />
            {recorder.status === 'requesting' ? 'Waiting for microphone access…'
              : recorder.status === 'finishing' ? 'Preparing clip…'
              : 'Recording ' + time(recorder.seconds) + ' / 0:30'}
          </div>
          {recorder.status === 'recording' && <button className="stop" onClick={recorder.finish}><Square fill="currentColor" /> Stop</button>}
          <button className="cancel" onClick={recorder.cancel}>Cancel</button>
        </div> : <>
          <div className="player">
            <button className="play" aria-label={playing ? 'Pause' : 'Play'} disabled={!playing && !ready} onClick={toggle}>
              {playing ? <Pause fill="currentColor" /> : !ready && !studio.error ? <LoaderCircle className="spin" /> : <Play className="triangle" fill="currentColor" />}
            </button>
            <div className="timeline">
              <div className="wave" aria-hidden="true">
                {(clip?.peaks ?? Array(110).fill(0)).map((height, i) =>
                  <i key={i} className={i / 110 < position / duration ? 'heard' : ''} style={{ height: Math.max(5, height) + '%' }} />)}
              </div>
              <input type="range" min={0} max={duration} step="0.01" value={position}
                aria-label="Playback position" aria-valuetext={time(position)} disabled={!ready}
                onChange={e => studio.seek(e.target.valueAsNumber)} />
              <span className="times">{time(position)}<span>{time(Math.round(duration))}</span></span>
            </div>
            <button title="Loop playback" aria-label="Loop playback" className="icon loop" aria-pressed={loop} onClick={() => setLoop(!loop)}><Repeat /></button>
          </div>
          <div className="controls">
            <div className="source">
              <button className="pill sample" title="Load the sample voice" disabled={loading} aria-pressed={studio.isSample} onClick={studio.useSample}><AudioLines />Sample</button>
              <button className="pill" disabled={loading} onClick={studio.record}><Mic />Record</button>
              <button className="pill" title="Choose an audio file up to 30 seconds" disabled={loading} onClick={() => file.current?.click()}><ArrowUpFromLine />Upload</button>
              <input ref={file} hidden type="file" accept="audio/*" aria-label="Choose audio file" onChange={e => {
                const selected = e.target.files?.[0]
                if (selected) void studio.upload(selected)
                e.target.value = ''
              }} />
            </div>
            <button className="icon download" onClick={studio.save} disabled={!ready} title="Download WAV" aria-label="Download WAV"><Download /></button>
          </div>
          {clip && !studio.isSample && <div className="filename"><FileAudio /><span>{clip.name}</span></div>}
        </>}
      </div>
    </section>
    <Notice message={studio.error} dismiss={() => studio.setError('')} />
    <section className="effects" aria-labelledby="effects-heading">
      <div className="section-head">
        <h2 id="effects-heading">Voice effects</h2>
        <div className="actions">
          <button role="switch" aria-checked={original} onClick={() => setOriginal(!original)}>
            <span className="switch" /> Hear original
          </button>
          <button className="shuffle" onClick={() => choose(index + 1 + Math.floor(Math.random() * (presets.length - 1)))}><Shuffle />Shuffle</button>
        </div>
      </div>
      <div className="effects-grid">
        {presets.map((p, i) =>
          <button key={p.id} className="effect" aria-pressed={!original && index === i} onClick={() => choose(i)}>
            <span className="tick"><Check /></span>
            <img src={'/art/' + p.id + '.webp'} alt="" draggable="false" />{p.name}
          </button>)}
      </div>
    </section>
    <section className="tuning" aria-labelledby="tune-heading">
      <div className="tune-head">
        <h2 id="tune-heading"><SlidersHorizontal /> Fine-tune</h2>
        <button className="reset" onClick={() => setTuning(defaults)}><RotateCcw /> Reset</button>
      </div>
      <div className="sliders">
        <Slider label="Pitch" min={-12} max={12} unit=" st" value={tuning.pitch}
          onChange={pitch => { setOriginal(false); setTuning({ ...tuning, pitch }) }} />
        <Slider label="Effect mix" max={100} unit="%" value={tuning.mix}
          onChange={mix => { setOriginal(false); setTuning({ ...tuning, mix }) }} />
        <Slider label="Volume" max={150} unit="%" value={tuning.volume}
          onChange={volume => setTuning({ ...tuning, volume })} />
      </div>
    </section>
  </div>
}
