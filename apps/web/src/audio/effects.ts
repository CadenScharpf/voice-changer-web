// Mono PCM throughout. The desktop presets use a 48 kHz signal path.
export const RATE = 48_000
export const MAX_SECONDS = 30
export const presets = [
  { id: 'robot', name: 'Robot', detail: 'A metallic voice with a digital buzz.', offset: 0 },
  { id: 'helium', name: 'Helium', detail: 'A squeaky, lighter-than-air voice.', offset: 9 },
  { id: 'deep', name: 'Deep', detail: 'A low, warm voice with extra bass.', offset: -5 },
  { id: 'radio', name: 'Radio', detail: 'A narrow, crackly vintage broadcast.', offset: 0 },
  { id: 'echo', name: 'Echo', detail: 'A voice that bounces off canyon walls.', offset: 0 },
  { id: 'demonic', name: 'Demonic', detail: 'A dark growl with a rumbling echo.', offset: -8 },
  { id: 'megaphone', name: 'Megaphone', detail: 'A punchy voice with a loudspeaker edge.', offset: 0 },
  { id: 'high', name: 'High', detail: 'A bright voice, five semitones higher.', offset: 5 },
] as const
export type Preset = (typeof presets)[number]
export const defaults = { pitch: 0, mix: 100, volume: 100 }
export type Tuning = typeof defaults

// The pitch shifter limits the combined preset offset and user adjustment.
export function pitchRange(preset: Preset) {
  return { min: Math.max(-12, -12 - preset.offset), max: Math.min(12, 12 - preset.offset) }
}

export function isDry(preset: Preset, tuning: Tuning) {
  return tuning.mix === 0 || (preset.id === 'high' && preset.offset + tuning.pitch === 0)
}

// Resample for pitch, then overlap short grains at a fixed stride to preserve
// timing. Match every new grain to the previous tail to avoid phase jumps.
export function shiftPitch(input: Float32Array, semitones: number) {
  if (!semitones) return input
  const speed = 2 ** (Math.max(-12, Math.min(12, semitones)) / 12)
  const hop = 480
  const radius = Math.round(hop / speed)
  const data = new Float32Array(Math.ceil(input.length / speed) + radius * 2 + hop * 2)
  for (let i = 0; i * speed < input.length; i++) {
    const t = i * speed
    const k = Math.floor(t)
    data[radius + i] = input[k] + ((input[k + 1] ?? 0) - input[k]) * (t - k)
  }

  const result = new Float32Array(input.length + hop * 2)
  const fade = Float32Array.from({ length: hop }, (_, i) => 0.5 - 0.5 * Math.cos(Math.PI * i / hop))
  for (let pos = 0; pos < input.length; pos += hop) {
    const center = radius + Math.round(pos / speed)
    let start = center
    let best = -Infinity
    let power = 0
    for (let j = 0; j < hop; j += 6) power += result[pos + j] ** 2
    if (power > 1e-7) {
      for (let delta = -radius; delta <= radius; delta += 4) {
        let dot = 0, energy = 0
        for (let j = 0; j < hop; j += 6) {
          const v = data[center + delta + j]
          dot += v * result[pos + j]
          energy += v * v
        }
        const score = dot / Math.sqrt(Math.max(1e-15, energy * power)) - 0.12 * (delta / radius) ** 2
        if (score > best) {
          start = center + delta
          best = score
        }
      }
    }
    for (let j = 0; j < hop; j++) {
      const old = result[pos + j]
      result[pos + j] = pos ? old + (data[start + j] - old) * fade[j] : data[start + j]
      result[pos + hop + j] = data[start + hop + j]
    }
  }
  return result.subarray(0, input.length)
}

function lowpass(hz: number) {
  const coefficient = 1 - Math.exp(-2 * Math.PI * hz / RATE)
  let y = 0
  return (x: number) => (y += coefficient * (x - y))
}

function echo(ms: number, feedback: number, amount: number) {
  const line = new Float32Array(RATE * ms / 1000)
  let cursor = 0
  return (x: number) => {
    const delayed = line[cursor]
    line[cursor] = x + delayed * feedback
    cursor = (cursor + 1) % line.length
    return x + delayed * amount
  }
}

function createStage(id: Preset['id']): (x: number, index: number) => number {
  const phase = 2 * Math.PI / RATE
  switch (id) {
    case 'robot':
      return (x, i) => Math.tanh(2.15 * x * (0.09 + 0.91 * Math.cos(i * phase * 67)))
    case 'radio':
    case 'megaphone': {
      const radio = id === 'radio'
      const top = lowpass(radio ? 3200 : 2300)
      const bottom = lowpass(radio ? 350 : 610)
      const delay = echo(42, 0.19, 0.27)
      return x => {
        const band = top(x - bottom(x))
        return radio ? 0.46 * Math.tanh(5.4 * band) : delay(0.36 * Math.tanh(11 * band))
      }
    }
    case 'demonic': {
      const filter = lowpass(3600)
      const delay = echo(93, 0.3, 0.32)
      return (x, i) => delay(0.62 * Math.tanh(4 * filter(x) * (0.73 + 0.27 * Math.cos(i * phase * 23))))
    }
    case 'echo': return echo(230, 0.35, 0.52)
    case 'helium':
    case 'deep': {
      const filter = lowpass(1600)
      const treble = 2 ** (1.5 * (id === 'helium' ? 0.53 : -0.44))
      return x => {
        const bass = filter(x)
        return (bass + (x - bass) * treble) * (id === 'deep' ? 1.13 : 1)
      }
    }
    case 'high': return x => x
  }
}

export function render(input: Float32Array, preset: Preset, pitch: number) {
  const shifted = shiftPitch(input, preset.offset + pitch)
  const process = createStage(preset.id)
  const output = new Float32Array(input.length)
  for (let i = 0; i < input.length; i++) output[i] = process(shifted[i], i)
  return output
}

// A pad is a copy of the audible mix at the time it was added. Share the
// same gain and clipping rules with WAV export, without encoding a file.
export function mixAudio(dry: Float32Array, wet: Float32Array, tuning: Tuning) {
  const mix = tuning.mix / 100
  const output = new Float32Array(dry.length)
  for (let i = 0; i < dry.length; i++) {
    const sample = (dry[i] * (1 - mix) + wet[i] * mix) * tuning.volume / 100
    output[i] = Math.max(-1, Math.min(1, sample))
  }
  return output
}

export function makeWav(dry: Float32Array, wet: Float32Array, tuning: Tuning) {
  const bytes = new ArrayBuffer(44 + dry.length * 2)
  const view = new DataView(bytes)
  const word = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++) view.setUint8(at + i, value.charCodeAt(i))
  }
  word(0, 'RIFF')
  view.setUint32(4, bytes.byteLength - 8, true)
  word(8, 'WAVEfmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, RATE * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  word(36, 'data')
  view.setUint32(40, bytes.byteLength - 44, true)
  const samples = mixAudio(dry, wet, tuning)
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(44 + i * 2, Math.round(32767 * samples[i]), true)
  }
  return bytes
}
