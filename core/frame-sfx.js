import { z, edit, frameIndex, int, label, register, unit } from './registry.js'
import { check } from './raster.js'
import { random } from './content.js'

const shape = {
  preset: z.literal('stone-impact').default('stone-impact'),
  seed: int(0, 2147483647).default(42),
  gain: unit.default(.72),
  durationMs: int(80, 500).default(240),
}
export const frameSfxSchema = z.strictObject(shape)
const rate = 24000

// Small seeded transient with two filtered layers: the initial mineral crack
// and a lower, shorter body thump. Inharmonic ringing fades underneath it.
export function renderFrameSfx(input) {
  const { seed, gain, durationMs } = frameSfxSchema.parse(input)
  const rand = random(seed ^ 0x34a5f927)
  const samples = Math.round(durationMs * rate / 1000)
  const decay = durationMs / 1000
  const frequencies = [352 + rand() * 126, 720 + rand() * 260, 1240 + rand() * 540]
  const phase = frequencies.map(() => rand() * Math.PI * 2)
  const taps = Array.from({ length: 3 + Math.floor(rand() * 2) }, () => ({
    at: .015 + rand() * Math.min(.11, decay * .43),
    power: .035 + rand() * .06,
  }))
  const wav = Buffer.alloc(44 + samples * 2)
  wav.write('RIFF', 0)
  wav.writeUInt32LE(wav.length - 8, 4)
  wav.write('WAVEfmt ', 8)
  wav.writeUInt32LE(16, 16)
  wav.writeUInt16LE(1, 20) // PCM, mono, signed 16-bit.
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(rate, 24)
  wav.writeUInt32LE(rate * 2, 28)
  wav.writeUInt16LE(2, 32)
  wav.writeUInt16LE(16, 34)
  wav.write('data', 36)
  wav.writeUInt32LE(samples * 2, 40)
  let low = 0, rumble = 0, previous = 0
  for (let i = 0; i < samples; i++) {
    const t = i / rate, white = rand() * 2 - 1
    low += .37 * (white - low)
    rumble += .069 * (white - rumble)
    const high = low - previous
    previous += .087 * (low - previous)
    const ring = frequencies.reduce((sum, hz, k) =>
      sum + (.13 - .028 * k) * Math.sin(2 * Math.PI * hz * t + phase[k]) * Math.exp(-(30 + k * 19) * t), 0)
    const chips = taps.reduce((sum, { at, power }) =>
      t < at ? sum : sum + power * high * Math.exp(-140 * (t - at)), 0)
    const crack = .8 * high * Math.exp(-125 * t)
    const body = .50 * rumble * Math.exp(-47 * t)
    const start = Math.min(1, t / .0012)
    const end = Math.min(1, (samples - 1 - i) / (rate * .024))
    const sample = Math.tanh(1.36 * (crack + body + ring + chips)) * start * end * gain
    wav.writeInt16LE(Math.round(32767 * sample), 44 + i * 2)
  }
  return wav
}

register(
  'sfx.preview',
  'Preview a reproducible local stone-impact cue as mono PCM WAV without saving anything.',
  shape,
  { preset: 'stone-impact' },
  (_, o) => {
    const sfx = frameSfxSchema.parse({ preset: o.preset, seed: o.seed, gain: o.gain, durationMs: o.durationMs })
    const wav = renderFrameSfx(sfx)
    return { mimeType: 'audio/wav', fileName: sfx.preset + '.wav', data: wav.toString('base64'), sfx }
  },
  'read',
)

edit(
  'sfx.assign_frame',
  'Assign a seeded stone cue to one drawing and set its existing frame event in a single editable revision.',
  { index: frameIndex, event: label, ...shape },
  { index: 0, event: 'mine-impact', preset: 'stone-impact' },
  (_, { index, event, preset, seed, gain, durationMs }, a) => {
    const frame = a.frames[index]
    check(frame, 'Frame not found')
    frame.sfx = frameSfxSchema.parse({ preset, seed, gain, durationMs })
    frame.event = event
    return { index, event, sfx: frame.sfx }
  },
)

edit(
  'sfx.clear_frame',
  'Remove the audio preset from the drawing without deleting its gameplay event.',
  { index: frameIndex },
  { index: 0 },
  (_, { index }, a) => {
    const frame = a.frames[index]
    check(frame, 'Frame not found')
    delete frame.sfx
    return { index, event: frame.event }
  },
)
