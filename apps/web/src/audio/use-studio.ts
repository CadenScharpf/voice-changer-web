import { useEffect, useMemo, useRef, useState } from 'react'
import { decode, getSample, type Clip } from './clip'
import { defaults, isDry, makeWav, mixAudio, presets, type Preset, type Tuning } from './effects'
import { Player } from './player'
import { useRecorder } from './use-recorder'

export function useStudio(active: boolean) {
  const [player] = useState(() => new Player())
  const [clip, setClip] = useState<Clip>()
  const [sample, setSample] = useState<Clip>()
  const [take, setTake] = useState<Clip>()
  const [effect, setEffect] = useState(0)
  const [tunings, setTunings] = useState<Partial<Record<Preset['id'], Tuning>>>({})
  const [original, setOriginal] = useState(false)
  const [loop, setLoop] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [processed, setProcessed] = useState<{
    input: Clip, effect: number, pitch: number, samples: Float32Array<ArrayBuffer>
  }>()
  // Keep the two most recent renders for fast comparisons on the same
  // phrase. Replacing or discarding the clip drops both cached versions.
  const renders = useMemo(() => new Map<string, Float32Array<ArrayBuffer>>(), [clip])
  const request = useRef(0)
  const recorder = useRecorder(blob => load(() => decode(blob, 'Recording')), setError)
  const recording = recorder.status !== 'idle'
  const preset = presets[effect]
  const tuning = tunings[preset.id] ?? defaults
  const dry = original || isDry(preset, tuning)
  const mixSettings = original ? { ...tuning, mix: 0 } : tuning
  function setTuning(next: Tuning) {
    setTunings(previous => ({ ...previous, [preset.id]: next }))
  }
  function choose(index: number, saved?: Tuning) {
    const next = (index + presets.length) % presets.length
    if (saved) setTunings(previous => ({ ...previous, [presets[next].id]: saved }))
    setOriginal(false)
    setEffect(next)
  }
  const ready = processed && processed.input === clip && processed.pitch === tuning.pitch
    && processed.effect === effect && !loading && !recording

  function pause() {
    player.pause()
    setPlaying(false)
    setPosition(player.position)
  }

  function selectClip(next?: Clip) {
    if (clip === next) return
    player.clear()
    setPlaying(false)
    setPosition(0)
    setProcessed(undefined)
    setClip(next)
    setError('')
  }

  async function load(read: () => Promise<Clip>, isSample = false) {
    const id = ++request.current
    setError('')
    setLoading(true)
    pause()
    try {
      const next = await read()
      if (id !== request.current) return
      selectClip(next)
      if (isSample) setSample(next)
      else setTake(next)
    } catch (e) {
      if (id === request.current) setError(e instanceof Error ? e.message : 'Unable to load audio.')
    } finally {
      if (id === request.current) setLoading(false)
    }
  }

  useEffect(() => {
    player.onEnd = () => {
      setPlaying(false)
      setPosition(0)
    }
    void load(getSample, true)
    return () => {
      request.current++
      player.dispose()
    }
  }, [player])

  useEffect(() => {
    if (!active) {
      pause()
      recorder.cancel()
    }
  }, [active])

  useEffect(() => {
    if (!clip) return
    const key = preset.id + '/' + tuning.pitch
    const useRender = (samples: Float32Array<ArrayBuffer>) => {
      renders.delete(key)
      renders.set(key, samples)
      if (renders.size > 2) renders.delete(renders.keys().next().value!)
      player.load(clip.samples, samples)
      setProcessed({ input: clip, effect, pitch: tuning.pitch, samples })
    }
    const cached = renders.get(key)
    if (cached) return useRender(cached)
    // Terminate obsolete work when scrubbing pitch or switching presets.
    const worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Float32Array<ArrayBuffer>>) => {
      useRender(data)
      worker.terminate()
    }
    worker.onerror = () => {
      worker.terminate()
      pause()
      setError('Could not apply the effect. Try another preset or reload the page.')
    }
    worker.postMessage({ samples: clip.samples, preset, pitch: tuning.pitch })
    return () => worker.terminate()
  }, [player, clip, effect, preset, tuning.pitch, renders])

  useEffect(() => player.setLevels(tuning, original), [player, tuning, original])
  useEffect(() => player.setLoop(loop), [player, loop])
  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setPosition(player.position), 30)
    return () => clearInterval(timer)
  }, [player, playing])

  async function toggle() {
    if (playing) return pause()
    if (!ready) return
    try {
      setPlaying(true)
      await player.play()
    } catch {
      pause()
      setError('Playback unavailable. Check your audio output and try again.')
    }
  }

  function save() {
    if (!ready || !clip) return
    const data = makeWav(clip.samples, processed.samples, mixSettings)
    const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'voicechanger-' + (dry ? 'original' : preset.id) + '.wav'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return {
    clip, isSample: !!clip && clip === sample, take, playing, position, loop, setLoop, tuning, setTuning,
    original, setOriginal, dry, choose,
    error, setError, preset, ready, loading, toggle, save, recorder, recording,
    renderMix() {
      if (ready && clip) return mixAudio(clip.samples, processed.samples, mixSettings)
    },
    seek(seconds: number) {
      player.seek(seconds)
      setPosition(player.position)
    },
    record() {
      pause()
      setError('')
      void recorder.record()
    },
    selectSample: () => sample ? selectClip(sample) : load(getSample, true),
    selectTake: () => selectClip(take),
    discard() {
      setTake(undefined)
      selectClip(sample)
      if (!sample) void load(getSample, true)
    },
    upload: (file: File) => load(() => decode(file, file.name)),
  }
}
