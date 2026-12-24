import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { isDry, makeWav, mixAudio, pitchRange, presets, render, RATE, defaults } from '../apps/web/src/audio/effects.ts'
import { readTunings } from '../apps/web/src/audio/tunings.ts'

const path = 'apps/web/public/audio/sample.wav'
const sample = readFileSync(path)
const dry = Float32Array.from({ length: (sample.length - 44) / 2 }, (_, i) =>
  sample.readInt16LE(i * 2 + 44) / 32768)

test('sample exports as mono PCM with correct duration and sizes', () => {
  const out = Buffer.from(makeWav(dry, dry, defaults))
  assert.equal(out.subarray(0, 4).toString(), 'RIFF')
  assert.equal(out.readUInt32LE(4), out.length - 8)
  assert.equal(out.readUInt32LE(40), out.length - 44)
  assert.equal(out.readUInt32LE(24), RATE)
  assert.equal(out.readUInt16LE(22), 1)
  assert.equal(out.length, 8 * RATE * 2 + 44)
})

test('a zero effect mix preserves dry audio and zero volume mutes', () => {
  const wet = render(dry, presets[0], 0)
  const original = makeWav(dry, dry, defaults)
  assert.deepEqual(makeWav(dry, wet, { ...defaults, mix: 0 }), original)
  const silent = makeWav(dry, wet, { ...defaults, volume: 0 })
  assert.ok(new Uint8Array(silent, 44).every(value => value === 0))
})

test('each preset produces a different finite signal at the original duration', () => {
  const results = []
  for (const preset of presets) {
    const wet = render(dry, preset, 0)
    assert.equal(wet.length, dry.length)
    assert(wet.every(Number.isFinite))
    assert(wet.some(n => Math.abs(n) > 0.02))
    assert(wet.some((n, i) => Math.abs(n - dry[i]) > 0.02))
    for (const other of results) assert(wet.some((n, i) => Math.abs(n - other[i]) > 0.02))
    results.push(wet)
  }
})

test('every available pitch step changes the rendered signal, including at the limits', () => {
  const phrase = dry.slice(0, RATE)
  for (const preset of presets) {
    const { min, max } = pitchRange(preset)
    assert.deepEqual([min, max], [-12 - Math.min(0, preset.offset), 12 - Math.max(0, preset.offset)])
    let previous = render(phrase, preset, min)
    for (let pitch = min + 1; pitch <= max; pitch++) {
      const next = render(phrase, preset, pitch)
      assert(next.some((n, i) => Math.abs(n - previous[i]) > 1e-4), preset.id + ' ' + pitch)
      previous = next
    }
    assert.equal(isDry(preset, defaults), false)
    assert.equal(isDry(preset, { ...defaults, mix: 0 }), true)
    assert.equal(isDry(preset, { ...defaults, pitch: -preset.offset }), preset.id === 'high')
  }
})

test('soundboard copies and downloaded PCM have matching mix, gain and clipping', () => {
  const original = Float32Array.of(-1, 0.5, 0, 1)
  const effect = Float32Array.of(-1, -0.5, 0.25, 1)
  const tuning = { pitch: 0, mix: 75, volume: 150 }
  const pad = mixAudio(original, effect, tuning)
  const wav = new DataView(makeWav(original, effect, tuning))
  assert.deepEqual([...pad], [-1, -0.375, 0.28125, 1])
  pad.forEach((v, i) => assert.equal(wav.getInt16(44 + i * 2, true), Math.round(v * 32767)))
})

test('saved tunings reject bad data, invalid shortcuts and out-of-range pitch', () => {
  const s = { name: 'Bright', key: 5, voice: 'helium', tuning: { ...defaults, pitch: 3 } }
  assert.deepEqual(readTunings('broken'), [])
  assert.deepEqual(readTunings(JSON.stringify([
    null, { ...s, voice: 'missing' }, { ...s, key: 10 }, { ...s, tuning: { ...defaults, pitch: 4 } },
    { ...s, name: ' ' }, { ...s, tuning: { ...defaults, mix: -1 } },
    { ...s, clip: 'private.wav', tuning: { ...s.tuning, extra: true } }, { ...s, name: 'Duplicate' },
  ])), [s])
})
