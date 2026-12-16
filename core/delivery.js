import { register, tools, z, asset, id, label, int, frameIndex } from './registry.js'
import { findAsset } from './store.js'
import { check, color, palette, png } from './raster.js'
import { pack, jsonFile, zip } from './pack.js'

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
export function createClips(scene,key){
 const clips=scene.cache.json.get(key+'-clips')
 return clips.map(clip=>{
  const tick=Math.min(...clip.frames.map(f=>f.ms))
  const animationKey=key+'-'+clip.name
  scene.anims.create({key:animationKey,frameRate:1000/tick,repeat:-1,
    frames:clip.frames.map(f=>({key,frame:f.key,duration:f.ms-tick}))})
  return animationKey
 })
}`
const godot = `extends RefCounted

# Pass a res:// directory containing atlas.png and animations.json.
static func load_pack(directory: String) -> SpriteFrames:
    var sheet: Texture2D = load(directory.path_join("atlas.png"))
    var clips = JSON.parse_string(FileAccess.get_file_as_string(directory.path_join("animations.json")))
    var frames := SpriteFrames.new()
    frames.remove_animation(&"default")
    for clip in clips:
        var tag := StringName(clip.name)
        frames.add_animation(tag)
        frames.set_animation_loop(tag, true)
        frames.set_animation_speed(tag, 10.0)
        for entry in clip.frames:
            var texture := AtlasTexture.new()
            texture.atlas = sheet
            var r = entry.rect
            texture.region = Rect2(r[0], r[1], r[2], r[3])
            frames.add_frame(tag, texture, float(entry.ms) / 100.0)
    return frames
`
register(
  'export.engine',
  'Create an engine bundle for Phaser or Godot 4. Frames preserve size, names, tags, events and millisecond timing.',
  {
    ids: z.array(id).min(1).max(64),
    engine: z.enum(['phaser', 'godot']),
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
        group = JSON.stringify([f.id, tag])
      if (!groups.has(group))
        groups.set(group, {
          name: f.id + '_' + groups.size + '_' + tag.replace(/[^a-zA-Z0-9_-]/g, '_'),
          tag,
          assetId: f.id,
          frames: [],
        })
      groups.get(group).frames.push({ key, index: f.frame, ms: f.duration, rect: f.rect, event: f.event })
    }
    const clips = Array.from(groups.values())
    for (let clip of clips) clip.frames.sort((a, b) => a.index - b.index)
    const god = o.engine === 'godot'
    const files = {
      'atlas.png': png(image),
      'atlas.json': jsonFile({
        frames,
        meta: { image: 'atlas.png', size: { w: image.w, h: image.h }, scale: '1' },
      }),
      'animations.json': jsonFile(clips),
      'metadata.json': jsonFile(metadata),
      [god ? 'spriteforge.gd' : 'spriteforge.js']: Buffer.from(god ? godot : phaser),
      'README.txt': Buffer.from(
        god
          ? 'Import the directory into Godot 4. Assign preload("res://pack/spriteforge.gd").load_pack("res://pack") to an AnimatedSprite2D sprite_frames property. Adjust the path to match your directory. Include animations.json in exported builds and use nearest filtering for pixel art.'
          : 'Import preloadPack and createClips from spriteforge.js. Call preloadPack(this, "art", "pack") in preload() then const keys = createClips(this, "art") in create(). Play keys[0] on a sprite with the art texture. Serve the folder over HTTP.',
      ),
    }
    return {
      data: zip(files).toString('base64'),
      mimeType: 'application/zip',
      fileName: 'spriteforge-' + o.engine + '.zip',
      metadata: { engine: o.engine, clips },
    }
  },
  'read',
)
