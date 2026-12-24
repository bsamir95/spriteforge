import { register, edit, result, z, int, label, rgb, id, point } from './registry.js'
import { adjust, bitmap, check, color, get, map, nearest, resize, set } from './raster.js'
import { adapt, random } from './content.js'
import { editable } from './store.js'
import { buildTraveler } from './traveler.js'
import { bodyProfiles, retargetBody } from './body-profile.js'
import { applyArchetype, archetypePalette, archetypes } from './archetypes.js'
import { repairGeneratedFishingLines } from './field-tools.js'
import { characterDirections, directionName, linkDirectionSet } from './direction-set.js'
import { orderedLayers, mapAttachmentPoints } from './layer-placement.js'

// Hand-authored pixel clusters. Each glyph belongs to a separate editable costume region.
const traveler = [
  '          dd        ',
  '         dlld       ',
  '      dddliildd     ',
  '     dliiillllld    ',
  '    dliilllccclld   ',
  '   dlllccccccclld   ',
  '   dlcccccdddddcd   ',
  '  dlcccdddhhhhddd   ',
  '  dcccdhhhaahhhhd   ',
  '  dccdhasaaaasaad   ',
  '  dccdhsaeaasaead   ',
  '  dccdhsaeaasaead   ',
  '   dcdhssaaaaassd   ',
  '   ddcddsssssssd    ',
  '    dddrrrrrrrdd    ',
  '   dbbdroooorrdcd   ',
  '   dbbdccrrcdllcd   ',
  '   dbbdlcdrcdclld   ',
  '    ddsddbbbdssad   ',
  '     ddldbgblddd    ',
  '     dcccllcccd     ',
  '      dddccddd      ',
  '      dbbddbbd      ',
  '     dbbbddbbbd     ',
  '     dddddddddd     ',
]
register(
  'generator.create_character',
  'Create an editable traveler, a side-facing rig study, or a modular character in one view or a linked four-direction set.',
  {
    name: label.optional(),
    character: z.enum(['forest-traveler', 'orchard-keeper']).default('forest-traveler'),
    hood: rgb.default('#368782'),
    outfit: rgb.optional(),
    scarf: rgb.default('#c94736'),
    skin: rgb.default('#ffc88a'),
    hair: rgb.default('#895039'),
    hairstyle: z.enum(['short', 'long']).default('short'),
    backpack: z.boolean().default(true),
    feather: z.boolean().default(true),
    showScarf: z.boolean().default(true),
    motion: z.enum(['idle', 'walk', 'run', 'still', 'set', 'water', 'farming', 'rig-study', 'tool-study', 'farm-study', 'modular-study']).default('idle'),
    handProp: z.enum(['none', 'lantern', 'parcel']).optional(),
    bodyShape: z.enum(Object.keys(bodyProfiles)).optional(),
    actionPack: z.enum(['standard', 'extended']).optional(),
    archetype: z.enum(archetypes).optional(),
    facing: z.enum(['left', 'right', 'down', 'up', 'all']).default('right'),
    revision: int(1, 2).default(2),
    scale: int(1, 8).default(1),
  },
  { motion: 'walk' },
  ({ p, store }, o) => {
    const skeletal = ['rig-study', 'tool-study', 'farm-study', 'modular-study'].includes(o.motion)
    if (skeletal)
      check(o.revision === 2 && (o.motion === 'modular-study' || ['right', 'left'].includes(o.facing)),
        'Choose a supported direction for the revision 2 skeleton')
    check(o.character !== 'orchard-keeper' || skeletal, 'Orchard Keeper is available in the skeletal studies')
    check(o.handProp === undefined || o.motion === 'modular-study', 'Hand props require the modular character study')
    check(o.bodyShape === undefined || o.motion === 'modular-study', 'Body profiles require the modular character study')
    check(o.actionPack !== 'extended' || o.motion === 'modular-study', 'The extended action pack requires the modular character study')
    check(!o.archetype || o.motion === 'modular-study', 'Archetypes require the modular character study')
    o.name ??= ({ male: 'Male traveler', female: 'Female traveler', farmer: 'Farmer', warrior: 'Warrior', 'temple-knight': 'Temple Knight', orc: 'Orc' })[o.archetype] ??
      (o.character === 'orchard-keeper' ? 'Orchard Keeper' : 'Forest traveler')
    if (o.revision === 2) {
      const { bodyShape, ...settings } = o
      const create = (config) => {
        const styled = archetypePalette(config)
        const character = buildTraveler(p, store, styled)
        applyArchetype(character, store, p.style, styled)
        return bodyShape ? repairGeneratedFishingLines(retargetBody(character, store, bodyShape), store) : character
      }
      if (o.motion === 'modular-study' && o.facing === 'all')
        return linkDirectionSet(characterDirections.map((facing) => create({ ...settings, facing, name: directionName(o.name, facing) })))
      return result(create(settings))
    }
    check(
      o.facing === 'right' && ['idle', 'walk', 'still'].includes(o.motion),
      'Use revision 2 for this motion or direction',
    )
    const shade = (ink, brightness) => adjust(color(ink), { brightness })
    const inks = {
      d: color('#291e35'),
      h: color('#6c3432'),
      b: color('#703f35'),
      e: color('#332132'),
      g: color('#ffc855'),
      c: shade(o.hood, -26),
      l: color(o.hood),
      i: shade(o.hood, 56),
      r: color(o.scarf),
      o: shade(o.scarf, 57),
      s: shade(o.skin, -54),
      a: color(o.skin),
    }
    let parts = ['Boots', 'Tunic', 'Head', 'Scarf'].map((name) => ({ name, image: bitmap(32, 32) }))
    traveler.forEach((row, y) =>
      [...row].forEach((glyph, x) => {
        if (inks[glyph])
          set(parts['ro'.includes(glyph) ? 3 : y < 14 ? 2 : y < 22 ? 1 : 0].image, x + 6, y + 4, inks[glyph])
      }),
    )
    let w = 32 * o.scale
    const a = store.add(
      p,
      o.name,
      'Characters',
      adapt(parts, p.style).map((l) => ({ ...l, image: resize(l.image, w, w) })),
      { source: 'Character template', generator: o, anchor: [0.5, 29 / 32] },
    )
    if (o.motion !== 'still') {
      const [feet, tunic, head, scarf] = a.layers
      a.frames = Array.from({ length: 8 }, (_, i) => {
        const walk = o.motion === 'walk',
          d = walk ? [0, -1, -1, 0, 0, -1, -1, 0][i] : i >= 3 && i <= 5 ? 1 : 0
        const overrides = { [head.id]: { y: d * o.scale }, [scarf.id]: { y: d * o.scale } }
        if (walk) {
          let src = store.pixels(a, feet.pixels)
          let b = map(src, (_, x, y) => {
            let dy = (x < w / 2 ? i === 1 || i === 2 : i === 5 || i === 6) ? 2 * o.scale : 0
            return get(src, x, y + dy)
          })
          overrides[feet.id] = { pixels: store.put(b) }
          overrides[tunic.id] = { y: d * o.scale }
        }
        return { tag: o.motion, duration: walk ? 95 : 165, overrides }
      })
    }
    return result(a)
  },
)
register(
  'particle.create_loop',
  'Render a periodic transparent effects track, with seeded particle phases and velocities.',
  {
    name: label.default('Particles'),
    kind: z.enum(['fireflies', 'snow', 'rain', 'embers']).default('fireflies'),
    seed: int(0, 2147483647).default(42),
    width: int(8, 384).default(96),
    height: int(8, 384).default(96),
    count: int(1, 400).default(30),
    frames: int(4, 60).default(20),
    fps: int(1, 60).default(12),
  },
  { kind: 'snow' },
  ({ store, p }, o) => {
    const rand = random(o.seed),
      { width: w, height: h, kind } = o
    const points = Array.from({ length: o.count }, () => [rand() * w, rand() * h, rand(), rand()])
    const match = p.style.locked ? nearest(p.style.palette) : (c) => c
    const a = store.add(p, o.name, 'Effects', [{ name: kind, image: bitmap(w, h) }], {
      source: 'Particles',
      seed: o.seed,
      generator: o,
    })
    const layer = a.layers[0]
    a.frames = Array.from({ length: o.frames }, (_, i) => {
      let b = bitmap(w, h),
        t = i / o.frames
      for (let [u, v, phase, speed] of points) {
        let k = (t + phase) % 1,
          theta = k * 2 * Math.PI
        let x = u + (kind === 'rain' ? 0 : Math.sin(theta + speed) * w * 0.05)
        let y =
          kind === 'fireflies'
            ? v + Math.cos(theta) * h * 0.04
            : kind === 'embers'
              ? h * (1 - k)
              : ((k * (speed < 0.7 ? 1 : 2)) % 1) * h
        let c = match(
          kind === 'snow'
            ? [230, 242, 255, 230]
            : kind === 'rain'
              ? [117, 176, 230, 154]
              : kind === 'embers'
                ? [255, 125, 38, Math.max(1, Math.round(255 * (1 - k)))]
                : [255, 235, 103, Math.round(144 + 111 * Math.sin(theta))],
        )
        for (let j = 0; j < (kind === 'rain' ? 4 : 1); j++)
          set(b, (Math.floor(x) + w) % w, (Math.floor(y) + j) % h, c)
      }
      let pixels = store.put(b)
      if (!i) layer.pixels = pixels
      return { tag: kind, duration: Math.round(1000 / o.fps), overrides: { [layer.id]: { pixels } } }
    })
    return result(a)
  },
)
edit(
  'draw.bezier',
  'Rasterize a cubic Bézier path between two endpoints with two control points.',
  {
    layerId: id.optional(),
    control: z.tuple([point, point, point, point]),
    color: rgb,
    size: int(1, 32).default(1),
  },
  {
    control: [
      [1, 1],
      [10, 20],
      [20, 10],
      [24, 24],
    ],
    color: '#ff2266',
  },
  (c, o, a, l) => {
    const [p, q, r, s] = o.control
    const points = Array.from({ length: 257 }, (_, i) => {
      let t = i / 256,
        u = 1 - t
      return [0, 1].map((k) =>
        Math.round(u ** 3 * p[k] + 3 * u * u * t * q[k] + 3 * u * t * t * r[k] + t ** 3 * s[k]),
      )
    })
    paint(c, { kind: 'pencil', points, color: o.color, size: o.size }, a, l)
  },
)
import { paint } from './edit.js'
edit(
  'transform.rotate',
  'Rotate an unlocked raster layer about the canvas center. Clips to current canvas.',
  {
    layerId: id.optional(),
    degrees: z.number().min(-360).max(360),
  },
  { degrees: 90 },
  ({ store }, o, a, l) => {
    let t = (o.degrees * Math.PI) / 180,
      c = Math.cos(t),
      s = Math.sin(t),
      u = (a.width - 1) / 2,
      v = (a.height - 1) / 2
    function rotate(hash) {
      let b = store.pixels(a, hash)
      return store.put(
        map(b, (_, x, y) =>
          get(b, Math.round(u + (x - u) * c + (y - v) * s), Math.round(v + (y - v) * c - (x - u) * s)),
        ),
      )
    }
    for (let target of [l, ...a.frames.map((f) => f.overrides[l.id])])
      if (target?.pixels) target.pixels = rotate(target.pixels)
    if (l.mask) l.mask = rotate(l.mask)
    mapAttachmentPoints(a, l, ([x, y]) => [
      Math.round(u + (x - u) * c - (y - v) * s),
      Math.round(v + (x - u) * s + (y - v) * c),
    ])
  },
)
edit(
  'layer.merge_down',
  'Bake two adjacent visible layers across all frames using their offsets, masks and opacity.',
  { layerId: id.optional() },
  {},
  ({ store }, o, a, l) => {
    let index = a.layers.indexOf(l)
    check(index > 0, 'Select a layer above the bottom layer')
    const lower = a.layers[index - 1]
    const merging = new Set([l.id, lower.id])
    check(!a.skeleton?.bindings.some((part) => merging.has(part.layerId)), 'Keep bone-bound layers separate')
    check(
      !(a.rigs || []).some((r) => r.layers.includes(l.id) || r.layers.includes(lower.id)),
      'Remove joints before merging layers',
    )
    check(
      !a.layers.some((layer) => layer.attachment &&
        (merging.has(layer.id) || merging.has(layer.attachment.parentId))),
      'Remove attachments before merging their layers',
    )
    editable(a, lower)
    check(
      l.visible && lower.visible && lower.blend === 'normal' && l.blend === 'normal',
      'Choose two visible layers with normal blending',
    )
    check(a.width * a.height * a.frames.length <= 16777216, 'Reduce frame count before merging')
    const orders = a.frames.map((frame) => {
      if (!frame.layerOrder) return null
      const order = orderedLayers(a.layers, frame.layerOrder).map((layer) => layer.id)
      check(Math.abs(order.indexOf(l.id) - order.indexOf(lower.id)) === 1, 'Layers must be adjacent in every frame')
      return order
    })
    const pair = { ...a, layers: [lower, l] }
    let merged = store.layer(lower.name, store.render(pair))
    a.frames.forEach((frame, i) => {
      const pixels = store.put(store.render(pair, i))
      if (pixels !== merged.pixels) frame.overrides[merged.id] = { pixels }
      delete frame.overrides[lower.id]
      delete frame.overrides[l.id]
      const order = orders[i]
      if (order) {
        order.splice(Math.min(order.indexOf(l.id), order.indexOf(lower.id)), 2, merged.id)
        frame.layerOrder = order
      }
    })
    a.layers.splice(index - 1, 2, merged)
    return { layerId: merged.id, changedLayers: [l.id, lower.id, merged.id] }
  },
)
