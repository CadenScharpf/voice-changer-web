import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { makeWav, presets, render, RATE, defaults } from '../apps/web/src/audio/effects.ts'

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
