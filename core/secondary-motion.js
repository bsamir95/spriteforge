import { bodyProfiles } from './body-profile.js'
import { clipOrder } from './clips.js'
import { check } from './raster.js'

export const secondaryDefaults = { hair: 100, coat: 100, scarf: 100 }
const accessoryBones = ['braid-root', 'braid-tip', 'coat-root', 'coat-hem', 'scarf-root']
const amplitude = { idle: 3, walk: 8, run: 13, jump: 10, attack: 12, hurt: 9, ko: 6, 'carry-idle': 3, 'carry-walk': 7,
  mine: 10, scythe: 9, 'fish-cast': 8, 'fish-wait': 2, 'fish-reel': 6, dig: 8 }
const clamp = (value, max) => Math.max(-max, Math.min(max, value))

function bindScarf(asset) {
  const layer = asset.layers.find(({ name }) => name === 'Scarf tail')
  const rig = asset.skeleton
  const binding = rig.bindings.find(({ layerId }) => layerId === layer?.id)
  if (!binding || binding.boneId !== 'torso' || rig.bones.some(({ id }) => id === 'scarf-root')) return
  check(rig.bones.length < 128, 'The skeleton has no room for another scarf bone')
  const [sx, sy] = bodyProfiles[asset.generator?.bodyShape || 'standard']
  const horizontal = rig.mirrorX ? 4 : asset.generator?.facing === 'up' ? 3 : -4
  const offset = [horizontal * asset.width * sx / 32, -asset.height * sy / 32]
  const pivot = [binding.pivot[0] + offset[0], binding.pivot[1] + offset[1]]
  rig.bones.push({ id: 'scarf-root', parentId: 'torso', offset })
  binding.boneId = 'scarf-root'
  // Keep the source pixel offset even after the master was resized or retargeted.
  binding.pivot = pivot
}

// A damped, pose-driven response is baked into editable per-frame keys. The
// delayed tip response is derived from the previous pose, not a second clock.
export function keyModularSecondary(asset, settings = secondaryDefaults) {
  bindScarf(asset)
  const available = new Set(asset.skeleton.bones.map(({ id }) => id))
  const sign = asset.skeleton.mirrorX || asset.generator?.facing === 'up' ? -1 : 1
  const scale = asset.height / 32
  for (const clip of asset.clips) {
    const order = clipOrder(asset, clip.tag)
    const duration = order.reduce((ms, index) => ms + asset.frames[index].duration, 0)
    const last = asset.frames[order.at(-1)]
    const total = Math.max(1, clip.loop ? duration : duration - last.duration)
    let elapsed = 0
    const seen = new Set()
    const strength = amplitude[clip.tag] ?? 7
    const reaction = (frame, previous) => {
      const lean = (frame.bonePose?.torso?.degrees ?? 0) - (previous.bonePose?.torso?.degrees ?? 0)
      const bounce = ((frame.bonePose?.hips?.y ?? 0) - (previous.bonePose?.hips?.y ?? 0)) / scale
      return clamp((-lean * 0.32 + sign * bounce * 1.4) * 100 / previous.duration, 6)
    }
    for (const [position, index] of order.entries()) {
      const frame = asset.frames[index]
      const phase = 2 * Math.PI * Math.min(1, elapsed / total)
      elapsed += frame.duration
      if (seen.has(index)) continue
      seen.add(index)
      const previous = asset.frames[order[position ? position - 1 : clip.loop ? order.length - 1 : position]]
      const earlier = asset.frames[order[position > 1 ? position - 2 : clip.loop ? (position + order.length - 2) % order.length : 0]]
      const envelope = position === 0 || (!clip.loop && position === order.length - 1) ? 0 : Math.sin(phase / 2)
      const drive = reaction(frame, previous)
      const delayed = reaction(previous, earlier)
      const motion = (phaseOffset, weight, response, amount) => {
        const value = clamp((sign * Math.sin(phase - phaseOffset) * strength * weight + response) * envelope * amount / 100, 25)
        return Math.sign(value) * Math.round(Math.abs(value))
      }
      const lean = frame.bonePose?.torso?.degrees ?? 0
      const keys = {
        'braid-root': motion(0.15, 0.8, drive, settings.hair),
        'braid-tip': motion(0.8, 1.15, delayed, settings.hair),
        'coat-root': motion(0.1, 0.55, drive * 0.5, settings.coat),
        'coat-hem': motion(0.7, 0.9, delayed * 0.7, settings.coat),
        'scarf-root': motion(0.4, 1.15, delayed, settings.scarf),
      }
      if (clip.tag === 'ko') {
        keys['coat-root'] = -lean * 0.55
        keys['coat-hem'] = -lean * 0.15
        keys['scarf-root'] -= lean * 0.5
      }
      for (const [id, degrees] of Object.entries(keys)) {
        if (available.has(id)) (frame.bonePose ??= {})[id] = { ...frame.bonePose[id], degrees }
      }
    }
  }
  asset.secondaryMotion = { ...settings }
  return asset.skeleton.bindings.filter(({ boneId }) => accessoryBones.includes(boneId)).map(({ layerId }) => layerId)
}
