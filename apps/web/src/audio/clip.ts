import { MAX_SECONDS, RATE } from './effects'

export type Clip = {
  name: string
  samples: Float32Array<ArrayBuffer>
  peaks: number[]
}

export async function decode(blob: Blob, name: string): Promise<Clip> {
  if (!blob.size) throw new Error('The clip is empty. Try another recording or file.')
  if (blob.size > 20 * 1024 * 1024) throw new Error('Choose an audio file under 20 MB.')
  const context = new OfflineAudioContext(1, 1, RATE)
  const decoded = await context.decodeAudioData(await blob.arrayBuffer()).catch(() => {
    throw new Error('Could not read this clip. Try a WAV or MP3 file.')
  })
  if (decoded.duration > MAX_SECONDS + 0.35) throw new Error('Choose a clip up to 30 seconds long.')
  const samples = new Float32Array(Math.min(decoded.length, MAX_SECONDS * RATE))
  for (let ch = 0; ch < decoded.numberOfChannels; ch++) {
    const channel = decoded.getChannelData(ch)
    for (let i = 0; i < samples.length; i++) samples[i] += channel[i] / decoded.numberOfChannels
  }
  const peaks = Array.from({ length: 110 }, (_, n) => {
    const step = samples.length / 110
    let peak = 0
    for (let i = Math.floor(n * step); i < (n + 1) * step && i < samples.length; i++) {
      peak = Math.max(peak, Math.abs(samples[i]))
    }
    return Math.sqrt(peak)
  })
  const max = Math.max(0.001, ...peaks)
  return { name, samples, peaks: peaks.map(p => Math.round(100 * p / max)) }
}

export async function getSample() {
  const response = await fetch('/audio/sample.wav')
  if (!response.ok) throw new Error('Sample unavailable. Try reloading or choose a file.')
  return decode(await response.blob(), 'Sample')
}
