import { pitchRange, presets, type Preset, type Tuning } from './effects.ts'

export type SavedTuning = {
  key: number
  name: string
  voice: Preset['id']
  tuning: Tuning
}

export const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9]

// Restore settings only. Never round-trip additional fields from storage.
export function readTunings(raw: string | null): SavedTuning[] {
  if (!raw) return []
  let values: unknown
  try { values = JSON.parse(raw) } catch { return [] }
  if (!Array.isArray(values)) return []
  const saved: SavedTuning[] = []
  for (const item of values.slice(0, keys.length)) {
    const preset = presets.find(p => p.id === item?.voice)
    if (!preset || !keys.includes(item.key) || saved.some(s => s.key === item.key)) continue
    if (typeof item.name !== 'string' || !item.name.trim() || item.name.length > 32) continue
    const { pitch, mix, volume } = item.tuning ?? {}
    const { min, max } = pitchRange(preset)
    if (![pitch, mix, volume].every(Number.isInteger) || pitch < min || pitch > max ||
      mix < 0 || mix > 100 || volume < 0 || volume > 150) continue
    saved.push({ key: item.key, name: item.name.trim(), voice: preset.id, tuning: { pitch, mix, volume } })
  }
  return saved
}
