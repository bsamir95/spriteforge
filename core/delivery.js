import { register, tools, z, asset, id, label, int, frameIndex } from './registry.js'
import { findAsset } from './store.js'
import { check, color, palette, png } from './raster.js'
import { pack, jsonFile, zip } from './pack.js'
import { clipSettings } from './clips.js'
import { unityManifest, unityPlayer, unityReadme } from './unity-export.js'

const toRGB = (c) =>
  color(c)
    .slice(0, 3)
    .map((n) => n / 255)
function hue(c) {
  const [r, g, b] = toRGB(c),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min
  if (delta < 0.08) return null
  return Math.round(
    ((max === r ? (g - b) / delta : max === g ? 2 + (b - r) / delta : 4 + (r - g) / delta) * 60 + 360) % 360,
  )
}
register(
  'style.from_reference',
  'Extract a versioned palette and dominant hue relationship from a reference asset. Only changes the style profile.',
  {
    ...asset,
    name: label.optional(),
    count: int(2, 128).default(24),
    lock: z.boolean().default(false),
  },
  { assetId: 'oak', count: 16 },
  ({ store, p }, o) => {
    const a = findAsset(p, o.assetId)
    const { colors } = palette(store.render(a), o.count)
    check(colors.length, 'The source has no visible colors')
    const hues = colors.map(hue).filter((x) => x !== null)
    const separation = hues.length
      ? Math.max(...hues.map((h) => Math.min(Math.abs(h - hues[0]), 360 - Math.abs(h - hues[0]))))
      : 0
    const harmony = !hues.length
      ? 'Achromatic'
      : separation <= 20
        ? 'Monochromatic'
        : separation < 65
          ? 'Analogous'
          : separation > 155
            ? 'Contains complementary hues'
            : 'Mixed hues'
    Object.assign(p.style, {
      palette: colors,
      name: o.name || a.name.slice(0, 84) + ' palette',
      locked: o.lock,
      references: [...new Set([...p.style.references, a.id])],
      version: p.style.version + 1,
    })
    return {
      style: p.style,
      hues,
      harmony,
      method: 'Angular separation from first dominant chromatic swatch',
    }
  },
)
function divisions(empty) {
  const size = empty.length,
    candidates = []
  for (let step = 4; step <= size / 2; step++) {
    if (size % step || size / step > 240) continue
    let ok = true
    for (let v = 0; v < size; v += step) {
      if ((v && !empty[v] && !empty[v - 1]) || empty.slice(v, v + step).every(Boolean)) {
        ok = false
        break
      }
    }
    if (ok) candidates.push(step)
  }
  return [...candidates, size]
}
register(
  'spritesheet.detect_grid',
  'Suggest uniform cells from transparent row and column gutters. Returns alternatives for manual confirmation, without slicing.',
  {
    ...asset,
    frame: frameIndex.default(0),
  },
  { assetId: 'campfire' },
  ({ p, store }, o) => {
    const b = store.render(findAsset(p, o.assetId), o.frame)
    const xs = Array(b.w).fill(true),
      ys = Array(b.h).fill(true)
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) if (b.data[(y * b.w + x) * 4 + 3]) xs[x] = ys[y] = false
    check(!xs.every(Boolean), 'Empty source')
    const choices = []
    for (const width of divisions(xs))
      for (const height of divisions(ys)) {
        const count = (b.w * b.h) / (width * height)
        if (count > 1 && count <= 240)
          choices.push({ width, height, columns: b.w / width, rows: b.h / height, count })
      }
    choices.sort((a, b) => b.count - a.count)
    return { suggested: choices[0] || null, alternatives: choices.slice(1, 16), requiresConfirmation: true }
  },
  'read',
)

const phaser = `// Call preloadPack(this, key, directory) in preload. Call createClips(this, key) in create.
export function preloadPack(scene,key,dir){
 scene.load.atlas(key,dir+'/atlas.png',dir+'/atlas.json')
 scene.load.json(key+'-clips',dir+'/animations.json')
}
export function createClips(scene,key,phaserVersion=globalThis.Phaser?.VERSION){
 // Phaser 3 adds duration to msPerFrame; Phaser 4 uses duration as an absolute
 // override. Browser globals supply VERSION automatically. ESM users can pass
 // Phaser.VERSION explicitly; retain legacy 3 semantics when it is unavailable.
 if(phaserVersion==null){console.warn('[SpriteForge] Phaser version unavailable; legacy Phaser 3 timing assumed. Pass Phaser.VERSION to createClips for Phaser 4.');phaserVersion=3}
 const major=Number(String(phaserVersion).split('.')[0])
 if(major!==3&&major!==4)throw Error('SpriteForge animation pack supports Phaser 3 or 4; pass Phaser.VERSION')
 const clips=scene.cache.json.get(key+'-clips')
 return clips.map(clip=>{
  const tick=Math.min(...clip.frames.map(f=>f.ms))
  const animationKey=key+'-'+clip.name
  scene.anims.create({key:animationKey,frameRate:1000/tick,repeat:clip.loop===false?0:-1,
    frames:clip.frames.map(f=>({key,frame:f.key,duration:major===4?f.ms:f.ms-tick}))})
  return animationKey
 })
}`
const godot = `extends RefCounted

# Direction and frame events are available in this manifest.
static func load_animations(directory: String) -> Array:
    return JSON.parse_string(FileAccess.get_file_as_string(directory.path_join("animations.json")))

# Pass a res:// directory containing atlas.png and animations.json.
static func load_pack(directory: String) -> SpriteFrames:
    var sheet: Texture2D = load(directory.path_join("atlas.png"))
    var clips := load_animations(directory)
    var frames := SpriteFrames.new()
    frames.remove_animation(&"default")
    for clip in clips:
        var tag := StringName(clip.name)
        frames.add_animation(tag)
        frames.set_animation_loop(tag, clip.get("loop", true))
        frames.set_animation_speed(tag, 10.0)
        for entry in clip.frames:
            var texture := AtlasTexture.new()
            texture.atlas = sheet
            var r = entry.rect
            texture.region = Rect2(r[0], r[1], r[2], r[3])
            frames.add_frame(tag, texture, float(entry.ms) / 100.0)
    return frames
`
// The length prefix separates asset IDs with underscores. An underscore in a
// tag always introduces a fixed-width UTF-16 escape, so even tags with equal
// old sanitized names remain distinct without looking at other package members.
function engineClipName(assetId, rawTag) {
  const tag = (rawTag ?? '').replace(/[^a-zA-Z0-9-]/g, char =>
    '_' + char.charCodeAt(0).toString(16).padStart(4, '0'))
  return 'clip_' + assetId.length + '_' + assetId + '_' + tag
}

register(
  'export.engine',
  'Create a Phaser, Godot 4 or Unity runtime bundle with clip direction, loop settings and ordered frames with event, duration and gameplay metadata.',
  {
    ids: z.array(id).min(1).max(64),
    engine: z.enum(['phaser', 'godot', 'unity']),
    pixelsPerUnit: int(1, 2048).default(32),
    padding: int(0, 16).default(1),
  },
  { ids: ['campfire'], engine: 'godot' },
  ({ p, store }, o) => {
    check(new Set(o.ids).size === o.ids.length, 'Remove repeated IDs')
    const items = []
    let budget = 0
    for (const key of o.ids) {
      let a = findAsset(p, key)
      budget += a.width * a.height * a.frames.length
      check(budget <= 16777216, 'Select fewer assets')
      a.frames.forEach((_, frame) => items.push({ asset: a, frame, image: store.render(a, frame) }))
    }
    const { image, metadata } = pack(items, { padding: o.padding, extrude: 1, atlas: true })
    const groups = new Map(),
      frames = {}
    for (let f of metadata.frames) {
      const [x, y, w, h] = f.rect,
        key = f.id + '-' + String(f.frame).padStart(3, '0')
      frames[key] = {
        frame: { x, y, w, h },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h },
        sourceSize: { w, h },
        pivot: { x: f.pivot[0], y: f.pivot[1] },
      }
      const tag = f.tag || 'Default',
        group = JSON.stringify([f.id, f.tag])
      if (!groups.has(group)) {
        const settings = clipSettings(findAsset(p, f.id), f.tag)
        groups.set(group, {
          name: engineClipName(f.id, f.tag),
          legacyName: f.id + '_' + groups.size + '_' + tag.replace(/[^a-zA-Z0-9_-]/g, '_'),
          tag,
          assetId: f.id,
          direction: settings?.direction ?? 'none',
          loop: settings?.loop ?? true,
          order: settings?.order,
          frames: [],
        })
      }
      const { hitboxes, hurtboxes, sockets } = f
      groups.get(group).frames.push({ key, index: f.frame, ms: f.duration, rect: f.rect, event: f.event,
        pivot: f.pivot, anchor: f.anchor,
        ...(hitboxes === undefined ? {} : { hitboxes, hurtboxes }), ...(sockets === undefined ? {} : { sockets }) })
    }
    const clips = Array.from(groups.values(), ({ order, ...clip }) => {
      if (order) {
        const byIndex = new Map(clip.frames.map((frame) => [frame.index, frame]))
        clip.frames = order.map((index) => byIndex.get(index))
      } else clip.frames.sort((a, b) => a.index - b.index)
      return clip
    })
    const god = o.engine === 'godot', unity = o.engine === 'unity'
    const files = {
      'atlas.png': png(image),
      'atlas.json': jsonFile({
        frames,
        meta: { image: 'atlas.png', size: { w: image.w, h: image.h }, scale: '1' },
      }),
      'animations.json': jsonFile(clips),
      'metadata.json': jsonFile(metadata),
      ...(unity ? {
        'SpriteforgePlayer.cs': Buffer.from(unityPlayer),
        'unity.json': jsonFile(unityManifest(clips, image, o.pixelsPerUnit)),
      } : { [god ? 'spriteforge.gd' : 'spriteforge.js']: Buffer.from(god ? godot : phaser) }),
      'README.txt': Buffer.from(
        (unity ? unityReadme : god
          ? 'Import the directory into Godot 4. Assign preload("res://pack/spriteforge.gd").load_pack("res://pack") to an AnimatedSprite2D sprite_frames property. Adjust the path to match your directory. Use load_animations() for facing direction and frame events, indexed in playback order. Include animations.json in exported builds and use nearest filtering for pixel art.'
          : 'Import preloadPack and createClips from spriteforge.js. Call preloadPack(this, "art", "pack") in preload() then const keys = createClips(this, "art", Phaser.VERSION) in create(). Phaser 3 uses additive frame timing; Phaser 4 uses absolute timing. Browser global Phaser.VERSION is auto-detected, while module consumers should pass the version explicitly (missing version retains legacy Phaser 3 timing with a warning). Play keys[0] on a sprite with the art texture. Serve the folder over HTTP.') +
        '\n\nClip IDs: use animations.json name, stable for the same asset ID and exact tag. To migrate an older integration, re-export the same asset list in the same order and find its old name in legacyName. Update references to name (Phaser prefixes the loader key and a hyphen). legacyName is migration metadata only, not a runtime alias. Existing exported ZIPs still use their original names.',
      ),
    }
    return {
      data: zip(files,{mtime:new Date(2000,0,1)}).toString('base64'),
      mimeType: 'application/zip',
      fileName: 'spriteforge-' + o.engine + '.zip',
      metadata: { engine: o.engine, clips },
    }
  },
  'read',
)
