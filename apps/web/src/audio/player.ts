import { RATE, type Tuning } from './effects'

// Keep the two tracks on the same audio clock so comparison, blend and
// volume changes can be applied immediately, even in the middle of a loop.
export class Player {
  private context?: AudioContext
  private tracks: { source: AudioBufferSourceNode, gain: GainNode }[] = []
  private startTime = 0
  private offset = 0
  private duration = 0
  private repeat = false
  private levels = [0, 1]
  private buffers: AudioBuffer[] = []
  onEnd = () => {}

  get playing() { return this.tracks.length > 0 }
  get position() {
    if (!this.playing) return this.offset
    const elapsed = Math.max(0, this.context!.currentTime - this.startTime)
    return this.repeat ? elapsed % this.duration : Math.min(elapsed, this.duration)
  }

  setLoop(enabled: boolean) {
    if (this.repeat === enabled) return
    const position = this.position
    this.repeat = enabled
    if (this.playing) this.seek(position)
  }

  setLevels(tuning: Tuning, original: boolean) {
    const mix = original ? 0 : tuning.mix / 100
    this.levels = [(1 - mix) * tuning.volume / 100, mix * tuning.volume / 100]
    this.tracks.forEach(({ gain }, i) => {
      gain.gain.setTargetAtTime(this.levels[i], this.context!.currentTime, 0.008)
    })
  }

  load(dry: Float32Array<ArrayBuffer>, wet: Float32Array<ArrayBuffer>) {
    const playing = this.playing
    this.pause()
    this.duration = dry.length / RATE
    this.buffers = [dry, wet].map(samples => {
      const buffer = new AudioBuffer({ length: samples.length, sampleRate: RATE, numberOfChannels: 1 })
      buffer.copyToChannel(samples, 0)
      return buffer
    })
    if (playing) this.start()
  }

  play() {
    this.context ??= new AudioContext()
    const resumed = this.context.resume()
    this.start()
    return resumed
  }

  private start() {
    if (!this.buffers.length || this.playing) return
    if (this.offset >= this.duration) this.offset = 0
    const ctx = this.context!
    const when = ctx.currentTime + 0.005
    this.startTime = when - this.offset
    this.tracks = this.buffers.map((buffer, i) => {
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = this.repeat
      const gain = ctx.createGain()
      gain.gain.value = this.levels[i]
      source.connect(gain).connect(ctx.destination)
      source.start(when, this.offset)
      return { source, gain }
    })
    this.tracks[0].source.onended = () => {
      this.stop()
      this.onEnd()
    }
  }

  seek(seconds: number) {
    const playing = this.playing
    this.pause()
    this.offset = Math.max(0, Math.min(seconds, this.duration))
    if (playing) this.start()
  }

  pause() {
    this.offset = this.position
    for (const { source, gain } of this.tracks) {
      source.onended = null
      source.stop()
      source.disconnect()
      gain.disconnect()
    }
    this.tracks = []
  }

  stop() {
    this.pause()
    this.offset = 0
  }

  clear() {
    this.stop()
    this.buffers = []
    this.duration = 0
  }

  dispose() {
    this.clear()
    void this.context?.close()
    this.context = undefined
  }
}
