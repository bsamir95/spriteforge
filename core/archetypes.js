import { bitmap, color, nearest, resize, set } from './raster.js'
import { solveSkeleton } from './skeleton.js'

const outline = '#272137'
const profiles = {
  male: { hood: '#486a82', outfit: '#805a41', scarf: '#ad6943' },
  female: { hood: '#694d81', outfit: '#7e526a', scarf: '#aa5266' },
  farmer: { hood: '#52794e', outfit: '#9b6d43', scarf: '#b45845' },
  warrior: { hood: '#66565b', outfit: '#8f604a', scarf: '#a35f49' },
  'temple-knight': { hood: '#8498b5', outfit: '#7685a1', scarf: '#535f9f' },
  orc: { hood: '#3d4436', outfit: '#846240', scarf: '#885548', skin: '#8dae62' },
}
export const archetypes = Object.keys(profiles)
export function archetypePalette(options) {
  const profile = profiles[options.archetype]
  if (!profile) return options
  const { hood, outfit, scarf, skin } = options
  return { ...options,
    ...(options.archetype === 'female' ? { character: 'orchard-keeper' } : {}),
    hood: hood === '#368782' ? profile.hood : hood, outfit: outfit ?? profile.outfit,
    scarf: scarf === '#c94736' ? profile.scarf : scarf, skin: skin === '#ffc88a' ? profile.skin ?? skin : skin }
}

const knightHelm = {
  down: [9, 6, ['....dddddd....','..ddhhgmmmdd..','.dhhmmgmmmmmd.','dhmmmmgmmmmmd','dmmddddddmmmmd',
    'dmmdssssdmmmmd','dmmmdgmmmsmmmd','.dmmmgmmmmsd..','..dsmmmmmsd...','...ddddddd....']],
  side: [9, 6, ['...dddddd.....','..dhhmmmmdd...','.dhmmmmmmmmd..','.dmmmmmmmmsmd.','dmmmmmmddddmmd',
    'dmmmmmdssdsmd.','dmmmmmsdsdsmd.','.dmmmmgmmssmd.','..dsmmmmmsmd..','...dddddddd...']],
  up: [9, 6, ['....dddddd....','..ddhhmmmmdd..','.dhhmmmmmmmmd.','dhmmmmmmmmmmmd','dmmmmgmmmmmmmd',
    'dmmmmgmmmmmsmd','dmmmsgmmmmsmmd','.dmmgmmmsmmmd.','..dmmmmmmmmd..','...dddddddd...']],
}
const cape = {
  down: [8,15,['..dd........dd..','.dbbd......dbbd.','dbbcd......dcbbd','dbcdd......ddcbd','dcdd........ddcd','.dd..........dd.']],
  side: [7,15,['...ddd....','..dbbd....','..dbldd...','.dbblcd...','.dbbcd....','dbbccd....','dbbcdd....','dcdd......','.dd.......']],
  up: [8,15,['...dddddddddd...', '..dblbbbbbcbdd..', '.dbblbbbbbccbbd.', '.dbllbbbbbcccbd.',
    'dbbllbbbbccccbbd', 'dbblbbbbbccccbbd', 'dbbllbbbbcccbbcd', '.dbbbdddddbbbcd.', '..ddd.....ddd...']],
}
const shoulderPads = {
  down: [6,15,['..ddd..........ddd..','.dottd........dttod.','dosstdd......ddssod','dommmd........dmmmod','.dddd..........dddd.']],
  side: [8,15,['..dddd.....','.dotttd....','dosssmdd...','dommmttd...','.ddoddd....']],
  up: [6,15,['..ddd..........ddd..','.dottd........dttod.','domstdd......ddtsod','dommmmd......dmmmmod','.dddd..........dddd.']],
}

export function applyArchetype(asset, store, style, options) {
  const { archetype, facing, scarf, skin } = options
  if (options.motion !== 'modular-study' || !asset.skeleton) return asset
  const face = facing === 'up' || facing === 'down' ? facing : 'side', mirror = facing === 'left'
  const { width, height } = asset
  const rest = solveSkeleton(asset.skeleton, {})
  const colors = {
    d: outline, h: '#bac9df', m: archetype === 'temple-knight' ? '#8498b5' : '#786748', s: archetype === 'orc' ? skin : '#52627f', g: '#dbbb62',
    a: skin, k: '#b27d62', n: '#544135', i: '#78584b', c: '#394274', b: scarf, l: '#7889c9', o: '#584331', t: '#ac8c57',
  }
  const match = style.locked ? nearest(style.palette) : (value) => value
  const inks = Object.fromEntries(Object.entries(colors).map(([key, hex]) => [key, match(color(hex))]))
  function art([x, y, rows]) {
    const b = bitmap(32, 32)
    rows.forEach((row, v) => [...row].forEach((key, u) => {
      if (inks[key]) set(b, mirror ? 31 - x - u : x + u, y + v, inks[key])
    }))
    return resize(b, width, height)
  }
  const at = (name) => asset.layers.findIndex((l) => l.name === name)
  function add(name, spec, boneId, index) {
    const pixels = art(spec)
    const l = store.layer(name, pixels)
    const joint = rest.get(boneId)
    asset.layers.splice(Math.max(0, index), 0, l)
    asset.skeleton.bindings.push({ layerId: l.id, boneId, pivot: [joint.x, joint.y] })
  }
  // A complete scalp and nape underneath removable headgear, not a fill
  // baked into the hood. The back view deliberately has no facial marks.
  const heads = {
    up: [10, 5, ['...dddddd...', '..diiinnnd..', '.diiinnnnnd.', 'diiinnnnnnnd', 'diinnnnnnnnd',
      'dinnnnnnnnnd', 'dnnnnnnnnnnd', 'dnnnnnnnnnnd', '.dnnnnnnnnd.', '..daaaaad...', '...daaad...', '....dad.....']],
    down: [10, 5, ['...dddddd...', '..diiinnnd..', '.diiinnnnnd.', 'diiinnnnnnnd', 'diiinnnnnnnd',
      '.daaaaaaaad.', '.daaaaaaaad.', '.daaaaaaaad.', '..daaaaaad..', '...daaaad...', '....daaad...', '....dad.....']],
    side: [12, 6, ['...dddddd...', '..diiinnnd..', '.diiinnnnnd.', 'diiinnnnnnnd', 'dinnnnnnnnnd',
      'dnnnaaaaaaad', '.dnaaaaaaaad', '.dnaaaaaaaad', '..daaaaaaad.', '...daaaaad..', '....dad.....']],
  }
  add('Head base', heads[face], 'head',
    Math.min(...['Hood', 'Feather', 'Face', 'Hair'].map(at).filter((index) => index >= 0)))
  if (archetype !== 'temple-knight') {
    add('Temple helmet', [0, 0, []], 'head', at('Eyes') + 1)
    asset.layers[at('Temple helmet')].visible = false
  }
  if (!['warrior', 'temple-knight', 'orc'].includes(archetype)) return asset
  for (const layer of asset.layers) if (['Scarf', 'Scarf tail'].includes(layer.name)) layer.visible = false
  if (archetype === 'temple-knight') {
    for (const l of asset.layers) if (['Hood','Feather'].includes(l.name)) l.visible = false
    add('Temple helmet', knightHelm[face], 'head', at('Eyes') + 1)
    add('Temple mantle', cape[face], 'coat-root', at('Tunic') + (face === 'up' ? 1 : 0))
    if (facing === 'down') add('Temple crest', [13,17,['..ddd..','.dghgd.','dghhhgd','.dghgd.','..dgd..']],
      'torso', at('Tunic') + 1)
  } else {
    add(archetype === 'orc' ? 'Orc pauldrons' : 'Warrior pauldrons', shoulderPads[face], 'torso', at('Tunic') + 1)
    if (archetype === 'orc') {
      for (const l of asset.layers) if (['Hood','Feather'].includes(l.name)) l.visible = false
      const hair = face === 'side'
        ? [9,5,['...dddddd.....','..dddddddd....','.ddddddddddd..','.dddddddddddd.','dddddddddddod.','dddd.......dd.']]
        : face === 'up' ? [10,5,['...dddddd...','..diiinnnd..','.diiinnnnnd.','diiinnnnnnnd','diinnnnnnnnd','dinnnnnnnnnd','dnnnnnnnnnnd','.dnnnnnnnnd.','..dnnnnnd...','...ddddd....']]
        : [9,5,['....ddddddd...','..dddddddddd..','.dddddddddddd.','dddddddddddddd','dddddddddddddd','ddd.......dddd']]
      add('Orc hairline', hair, 'head', face === 'up' ? at('Eyes') + 1 : at('Face'))
      if (face === 'up' && at('Hair') >= 0) asset.layers[at('Hair')].visible = false
      if (facing !== 'up') add('Orc tusks', facing === 'down'
        ? [12,13,['s.....s','h..s..h','shssshs']]
        : [18,13,['s...s','h.s.h','shshs']], 'head', at('Eyes') + 1)
    }
  }
  return asset
}
