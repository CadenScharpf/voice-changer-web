import { useEffect, useRef, useState } from 'react'
import { decode, getSample, type Clip } from './clip'
import { defaults, makeWav, presets } from './effects'
import { Player } from './player'
import { useRecorder } from './use-recorder'

export function useStudio(active: boolean) {
  const [player] = useState(() => new Player())
  const [clip, setClip] = useState<Clip>()
  const [sample, setSample] = useState<Clip>()
  const [effect, setEffect] = useState(0)
  const [tuning, setTuning] = useState(defaults)
  const [original, setOriginal] = useState(false)
  const [loop, setLoop] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [position, setPosition] = useState(0)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [processed, setProcessed] = useState<{
    input: Clip, effect: number, pitch: number, samples: Float32Array<ArrayBuffer>
  }>()
  const request = useRef(0)
  const recorder = useRecorder(blob => load(() => decode(blob, 'Recording')), setError)
  const recording = recorder.status !== 'idle'
  const preset = presets[effect]
  const ready = processed && processed.input === clip && processed.pitch === tuning.pitch
    && processed.effect === effect && !loading && !recording

  function pause() {
    player.pause()
    setPlaying(false)
    setPosition(player.position)
  }

  async function load(read: () => Promise<Clip>, isSample = false) {
    const id = ++request.current
    setError('')
    setLoading(true)
    pause()
    try {
      const next = await read()
      if (id !== request.current) return
      player.stop()
      setPosition(0)
      setClip(next)
      if (isSample) setSample(next)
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
    // Terminate obsolete work when scrubbing pitch or switching presets.
    const worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }: MessageEvent<Float32Array<ArrayBuffer>>) => {
      player.load(clip.samples, data)
      setProcessed({ input: clip, effect, pitch: tuning.pitch, samples: data })
      worker.terminate()
    }
    worker.onerror = () => {
      pause()
      setError('Could not apply the effect. Try another preset or reload the page.')
    }
    worker.postMessage({ samples: clip.samples, preset, pitch: tuning.pitch })
    return () => worker.terminate()
  }, [player, clip, effect, preset, tuning.pitch])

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
    const data = makeWav(clip.samples, processed.samples, { ...tuning, mix: original ? 0 : tuning.mix })
    const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'voicechanger-' + (original ? 'original' : preset.id) + '.wav'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return {
    clip, isSample: !!clip && clip === sample, playing, position, loop, setLoop, tuning, setTuning, original, setOriginal,
    error, setError, preset, ready, loading, toggle, save, recorder, recording,
    choose(index: number) {
      setOriginal(false)
      setEffect((index + presets.length) % presets.length)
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
    useSample: () => load(sample ? async () => sample : getSample, true),
    upload: (file: File) => load(() => decode(file, file.name)),
  }
}
