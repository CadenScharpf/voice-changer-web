import { render, type Preset } from './effects'

type Job = { samples: Float32Array, preset: Preset, pitch: number }

self.onmessage = ({ data }: MessageEvent<Job>) => {
  const output = render(data.samples, data.preset, data.pitch)
  self.postMessage(output, { transfer: [output.buffer] })
}
