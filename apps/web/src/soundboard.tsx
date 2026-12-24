import { useEffect, useRef, useState } from 'react'
import { AudioLines, BellRing, HandMetal, Plus, Square, Trash2, Waves } from 'lucide-react'
import { Artwork } from './artwork'
import { Notice, Slider } from './studio'
import { decode } from './audio/clip'
import { RATE } from './audio/effects'

const starters = ['Applause', 'Buzzer', 'Spring']
const icons = [HandMetal, BellRing, Waves]

type Pad = { name: string, audio?: AudioBuffer, pending?: boolean }

export function usePadBank() {
  const [pads, setPads] = useState<(Pad | null)[]>(() =>
    Array.from({ length: 9 }, (_, i) => starters[i] ? { name: starters[i] } : null))

  function setPad(index: number, value: Pad | null) {
    setPads(old => old.map((pad, i) => i === index ? value : pad))
  }

  function store(index: number, name: string, samples: Float32Array<ArrayBuffer>) {
    const audio = new AudioBuffer({ length: samples.length, numberOfChannels: 1, sampleRate: RATE })
    audio.copyToChannel(samples, 0)
    setPad(index, { name, audio })
  }

  return { pads, setPad, store }
}
export type PadBank = ReturnType<typeof usePadBank>

export function Soundboard({ active, bank }: { active: boolean, bank: PadBank }) {
  const { pads, setPad, store } = bank
  const [volume, setVolume] = useState(75)
  const [playing, setPlaying] = useState<number[]>([])
  const [error, setError] = useState('')
  const context = useRef<AudioContext | null>(null)
  const gain = useRef<GainNode | null>(null)
  const sources = useRef(new Map<number, AudioBufferSourceNode>())
  const buffers = useRef(new Map<number, AudioBuffer>())
  const input = useRef<HTMLInputElement>(null)
  const target = useRef(0)

  function stop(index: number) {
    const source = sources.current.get(index)
    if (!source) return
    source.onended = null
    // A user can stop or retrigger a pad while its first fetch is pending.
    if (source.buffer) source.stop()
    source.disconnect()
    sources.current.delete(index)
    setPlaying([...sources.current.keys()])
  }

  function stopAll() {
    for (const key of sources.current.keys()) stop(key)
  }

  async function trigger(index: number) {
    const pad = pads[index]
    if (pad?.pending) return
    setError('')
    if (!pad) {
      target.current = index
      input.current?.click()
      return
    }
    stop(index)
    if (sources.current.size === 4) stop(sources.current.keys().next().value!)
    let source: AudioBufferSourceNode | undefined
    try {
      const ctx = context.current ??= new AudioContext()
      if (!gain.current) {
        gain.current = ctx.createGain()
        gain.current.gain.value = volume / 100
        gain.current.connect(ctx.destination)
      }
      source = ctx.createBufferSource()
      sources.current.set(index, source)
      setPlaying([...sources.current.keys()])
      await ctx.resume()
      let audio = pad.audio ?? buffers.current.get(index)
      if (!audio) {
        const response = await fetch('/audio/' + starters[index] + '.wav')
        if (!response.ok) throw new Error()
        audio = await ctx.decodeAudioData(await response.arrayBuffer())
        buffers.current.set(index, audio)
      }
      if (sources.current.get(index) !== source) return
      source.buffer = audio
      source.connect(gain.current)
      source.onended = () => stop(index)
      source.start()
    } catch {
      if (sources.current.get(index) !== source) return
      stop(index)
      setError('Could not play this sound. Try another clip.')
    }
  }

  async function add(file: File, index: number) {
    // Reserve this slot even if the user returns to the studio while decoding.
    setPad(index, { name: 'Loading…', pending: true })
    try {
      const { samples } = await decode(file, file.name)
      store(index, file.name, samples)
    } catch (e) {
      setPad(index, null)
      setError(e instanceof Error ? e.message : 'Could not load that clip.')
    }
  }

  useEffect(() => {
    if (!active) stopAll()
  }, [active])

  useEffect(() => () => {
    stopAll()
    void context.current?.close()
  }, [])

  useEffect(() => {
    if (!active) return
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return
      if (event.key === 'Escape') stopAll()
      const index = Number(event.key) - 1
      if (pads[index]) void trigger(index)
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  })

  return <div hidden={!active}>
    <section className="hero board">
      <Artwork id="soundboard" playing={!!playing.length} />
      <div className="console">
        <h1>Soundboard</h1>
        <p className="detail">Tap a pad or press its number key. Layer up to four sounds.</p>
        <div className="board-controls">
          <button className="pill" disabled={!playing.length} onClick={stopAll}><Square fill="currentColor" />Stop all</button>
          <Slider label="Volume" max={100} unit="%" value={volume} onChange={v => {
            setVolume(v)
            if (gain.current) gain.current.gain.value = v / 100
          }} />
        </div>
      </div>
    </section>
    <Notice message={error} dismiss={() => setError('')} />
    <div className="section-head"><h2>Sound pads</h2><span>Clips up to 30 seconds</span></div>
    <input ref={input} hidden aria-label="Choose pad audio" type="file" accept="audio/*" onChange={e => {
      const file = e.target.files?.[0]
      if (file) void add(file, target.current)
      e.target.value = ''
    }} />
    <section className="pads">
      {pads.map((pad, i) => {
        const Icon = pad ? icons[i] ?? AudioLines : Plus
        return <div className="pad" key={i}>
          <button className={pad ? 'has-sound' : 'empty'} disabled={pad?.pending} aria-pressed={playing.includes(i)}
            aria-label={pad ? pad.name : 'Add clip to pad ' + (i + 1)} onClick={() => trigger(i)}>
            <kbd>{i + 1}</kbd><Icon /><span>{pad?.name ?? 'Add clip'}</span>
          </button>
          {i >= 3 && pad && !pad.pending && <button className="icon remove" aria-label={'Remove ' + pad.name} onClick={() => {
            stop(i)
            setPad(i, null)
          }}><Trash2 /></button>}
        </div>
      })}
    </section>
  </div>
}
