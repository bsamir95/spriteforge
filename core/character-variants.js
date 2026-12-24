import { asset, int, label, register, rgb, tools, z } from './registry.js'
import { bitmap, blit, check, png } from './raster.js'
import { digest, findAsset } from './store.js'
import { characterDirections, eightCharacterDirections, directionSetMembers } from './direction-set.js'
import { clipOrder } from './clips.js'
import { frameGameMetadata } from './game-metadata.js'

const paletteRecipe = z.strictObject({
  name: label,
  layers: z.array(label).min(1).max(16),
  mapping: z.array(z.strictObject({ from: rgb, to: rgb })).min(1).max(64),
})
const equipmentRecipe = z.strictObject({
  name: label,
  layers: z.array(z.strictObject({ name: label, visible: z.boolean() })).min(1).max(12),
})
const shape = {
  ...asset, name: label, tag: label.default('walk'),
  palettes: z.array(paletteRecipe).min(1).max(3),
  equipment: z.array(equipmentRecipe).min(1).max(2),
  position: int(0, 239).default(0),
  preserveExistingEdgeContact: z.boolean().optional(),
}
const example = {
  assetId: 'orc-front', name: 'Orc', palettes: [
    { name: 'Ember', layers: ['Tunic'], mapping: [{ from: '#64506a', to: '#984957' }] },
  ], equipment: [{ name: 'Guard', layers: [{ name: 'Orc pauldrons', visible: true }] }],
}
const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/)
const tool = (ctx, name, args) => tools.get(name).run(ctx, args)
function stable(value) {
  return Array.isArray(value) ? value.map(stable) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, stable(value[key])])) : value
}
function reviewToken(ctx, { reviewToken: previous, expectedVersion, ...recipe }) {
  return digest(JSON.stringify(stable({ format: 'character-variants-v1', version: ctx.row.version, recipe })))
}

function unique(items, message) {
  check(new Set(items).size === items.length, message)
}
function layer(a, name) {
  const layers = a.layers.filter((entry) => entry.name === name)
  check(layers.length === 1 && !layers[0].vector, 'Expected one raster layer called ' + name + ' in ' + a.name)
  return layers[0]
}
function motion(a, order) {
  return JSON.stringify({
    size: [a.width, a.height], anchor: a.anchor, pivot: a.pivot, skeleton: a.skeleton, rigs: a.rigs, clips: a.clips,
    frames: a.frames.map((frame) => ({
      ...frame,
      overrides: Object.fromEntries(Object.entries(frame.overrides).map(([id, { pixels, ...other }]) =>
        [id, other]).filter(([, other]) => Object.keys(other).length)),
    })),
    exported: order.map((index) => frameGameMetadata(a, index)),
  })
}
function collectColors({ data }, colors) {
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue
    colors.add('#' + data.readUIntBE(i, 3).toString(16).padStart(6, '0'))
    check(colors.size <= 256, 'Variant palette exceeds 256 visible colors')
  }
}

// Collect only native boundary alpha samples. RGB is deliberately ignored:
// the same source-owned edge pixels may be recolored without new contact.
function edgeAlpha({w,h,data}) {
  const out=Buffer.alloc(w*Math.min(h,2)+Math.max(h-2,0)*Math.min(w,2))
  let at=0
  for(let x=0;x<w;x++)out[at++]=data[x*4+3]
  for(let y=1;y<h-1;y++){
    out[at++]=data[y*w*4+3]
    if(w>1)out[at++]=data[(y*w+w-1)*4+3]
  }
  if(h>1)for(let x=0;x<w;x++)out[at++]=data[((h-1)*w+x)*4+3]
  return out
}
const hasEdge = mask => mask.some(alpha=>alpha!==0)

function build(ctx, o, preview) {
  const { assets: originals, directions } = directionSetMembers(ctx.p, o.assetId)
  check([characterDirections.length,eightCharacterDirections.length].includes(directions.length) &&
    originals.every((a) => a.skeleton && !a.styleFamily && (directions.length===characterDirections.length||a.layers.every(l=>!l.vector))),
    'Variant matrix needs four or eight linked skeletal raster views')
  const [w, h] = [originals[0].width, originals[0].height]
  check(originals.every((a) => a.width === w && a.height === h) && w <= 128 && h <= 128,
    'Variant matrix needs matching canvases at most 128×128')
  const orders = originals.map((a) => clipOrder(a, o.tag))
  check(orders.every((order) => order.length > o.position), 'The preview position must exist in the selected clip for every view')
  const count = o.palettes.length * o.equipment.length
  check(w * h * orders.reduce((sum, order) => sum + order.length, 0) * (count + 1) <= 8_000_000,
    'Variant matrix preview exceeds 8 million clip pixels')
  check(w * h * originals.reduce((sum, a) => sum + a.frames.length, 0) * count <= 32_000_000,
    'Variant matrix exceeds 32 million source frame pixels')
  unique(o.palettes.map((p) => p.name), 'Palette names must be unique')
  unique(o.equipment.map((p) => p.name), 'Equipment names must be unique')
  for (const p of o.palettes) {
    unique(p.layers, 'Palette layer names must be unique')
    unique(p.mapping.map(({ from }) => from.toLowerCase()), 'Palette inputs must be unique')
  }
  for (const p of o.equipment) unique(p.layers.map(({ name }) => name), 'Equipment layer names must be unique')

  // Keep the same 32M source-frame limit and, in explicit edge review,
  // count the baseline plus all variant frames against that limit. This
  // bounds the extra full-animation verification without changing defaults.
  const framePixels=w*h*originals.reduce((sum,a)=>sum+a.frames.length,0)
  let edgeReviewPixels=framePixels*(count+1)
  if(o.preserveExistingEdgeContact)check(edgeReviewPixels<=32_000_000,
    'Source edge preservation exceeds 32 million source and variant frame pixels')
  const baseEdges=o.preserveExistingEdgeContact?originals.map(a=>a.frames.map((_,i)=>edgeAlpha(ctx.store.render(a,i)))):null
  const preservedEdges=baseEdges?{
    policy:'exact-source-boundary-alpha', framesChecked:0,
    sourceEdgeFrames:baseEdges.reduce((sum,masks)=>sum+masks.filter(hasEdge).length,0),
    framesWithPreservedContact:0,
    limitation:'Existing contact is retained; raster boundary equality cannot prove pixels outside the source canvas.',
  }:null
  const baseMotion = originals.map((a, i) => motion(a, orders[i]))
  const allowed = new Set(), seenLayers = new Set()
  const enabled = new Set(o.equipment.flatMap(({ layers }) => layers.filter(({ visible }) => visible).map(({ name }) => name)))
  for (let i = 0; i < originals.length; i++) {
    const a = originals[i]
    for (const index of orders[i]) {
      collectColors(ctx.store.render(a, index), allowed)
      for (const l of a.layers) {
        if (!l.visible && !enabled.has(l.name)) continue
        const pixels = a.frames[index].overrides[l.id]?.pixels ?? l.pixels
        if (typeof pixels !== 'string' || seenLayers.has(pixels)) continue
        seenLayers.add(pixels)
        collectColors(ctx.store.pixels(a, pixels), allowed)
      }
    }
  }
  check(allowed.size > 0, 'Accepted master clip is blank')
  const names = new Set(Object.values(ctx.p.assets).map(({ name }) => name))
  const planned = new Set(), seen = directions.map(() => new Set())
  const items = []
  const image = preview ? bitmap(w * directions.length, h * count) : null

  for (const palette of o.palettes) for (const equipment of o.equipment) {
    const name = [o.name, palette.name, equipment.name].join(' · ')
    check(name.length <= 80, 'Shorten the character, palette or equipment name (combined limit: 80 characters)')
    check(!planned.has(name), 'Variant names overlap: ' + name)
    planned.add(name)
    const fork = tool(ctx, 'character.duplicate_direction_set', { assetId: o.assetId, name })
    const legal = [...new Set([...allowed, ...palette.mapping.map(({ to }) => to.toLowerCase())])]
    check(legal.length <= 256, 'Mapped variant palette exceeds 256 colors')
    const frames = []
    for (let i = 0; i < directions.length; i++) {
      const direction = directions[i]
      const a = findAsset(ctx.p, fork.directionSet.members[direction])
      check(!names.has(a.name), 'A variant already exists with name ' + a.name)
      names.add(a.name)
      tool(ctx, 'palette.map_layers', {
        assetId: a.id, layerIds: palette.layers.map((key) => layer(a, key).id), mapping: palette.mapping,
      })
      for (const { name: key, visible } of equipment.layers) {
        const part = layer(a, key)
        if (part.visible !== visible) {
          // Adding or removing a layer that itself touches the edge may
          // change hidden edge occupancy even when the composite mask is
          // identical. Preserve mode intentionally refuses that ambiguity.
          if(baseEdges){
            edgeReviewPixels+=a.width*a.height*a.frames.length
            check(edgeReviewPixels<=32_000_000,'Source edge preservation exceeds 32 million source, variant and visibility-layer frame pixels')
            check(a.frames.every((_,index)=>!hasEdge(edgeAlpha(ctx.store.render(a,index,part.id)))),
              a.name+': visibility changes on an edge-touching layer cannot preserve source boundary evidence: '+key,'VARIANT_QA_FAILED')
          }
          tool(ctx, 'layer.update', { assetId: a.id, layerId: part.id, patch: { visible } })
        }
      }
      const order = clipOrder(a, o.tag)
      check(motion(a, order) === baseMotion[i], 'Variant changed animation or gameplay metadata: ' + a.name)
      const auditTool = tools.get('quality.audit_animation')
      const audit = auditTool.run(ctx, auditTool.schema.parse({
        assetId: a.id, tags: [o.tag], palette: { source: { kind: 'colors', colors: legal } },
      })).validation
      const broken = audit.palette.framesOutside || audit.issues.some(({ code }) => code === 'empty-frame' || (!baseEdges && code === 'canvas-edge-contact'))
      const evidence = audit.palette.examples[0]
      check(!broken, a.name + ': ' + (evidence
        ? 'off-palette ' + evidence.colors[0].color + ' at clip position ' + evidence.position
        : 'empty or canvas-edge frame in ' + o.tag), 'VARIANT_QA_FAILED')
      const renders = order.map((index) => ctx.store.render(a, index))
      if(baseEdges){
        const renderedClip=new Map(order.map((index,j)=>[index,renders[j]]))
        for(let index=0;index<a.frames.length;index++){
          const observed=edgeAlpha(renderedClip.get(index)??ctx.store.render(a,index))
          check(observed.equals(baseEdges[i][index]),a.name+': source edge alpha changed at frame '+index,'VARIANT_QA_FAILED')
          preservedEdges.framesChecked++
          if(hasEdge(observed))preservedEdges.framesWithPreservedContact++
        }
      }
      const clipHash = digest(Buffer.concat(renders.map(({ data }) => data)))
      check(!seen[i].has(clipHash), 'Variant looks identical to another ' + direction + ' clip: ' + name, 'DUPLICATE_VARIANT')
      seen[i].add(clipHash)
      if (preview) blit(image, renders[o.position], i * w, items.length * h)
      frames.push({ direction, frames: order.length, clipHash })
    }
    items.push({ name, palette: palette.name, equipment: equipment.name, views: frames,
      ...(preview ? {} : { assetId: fork.assetId, directionSet: fork.directionSet }) })
  }
  const validation = { status: 'Passed', visual: 'Human Review Required', variants: count, tag: o.tag,
    framesChecked: count * orders.reduce((sum, order) => sum + order.length, 0), motionPreserved: true,
    ...(preservedEdges?{edgeContact:preservedEdges}:{}) }
  const output = { count, items, validation, directions, position: o.position, cellSize: [w, h] }
  if (!preview) return { ...output, committed: true, assetId: items[0].assetId, assetIds: items.flatMap(({ directionSet }) => Object.values(directionSet.members)) }
  return { ...output, reviewToken: reviewToken(ctx, o), committed: false, fileName: 'character-variants.png',
    mimeType: 'image/png', data: png(image).toString('base64') }
}

register('character.preview_variants',
  'Preview a 1–6 variant palette/equipment matrix on a linked four- or eight-view skeletal raster character. Checks the selected clip; optional preserveExistingEdgeContact reviews exact source boundary alpha across all frames. Returns a native contact sheet and review token, saves nothing.',
  shape, example, (ctx, o) => build(ctx, o, true), 'preview')
register('character.create_variants',
  'Save the previously reviewed matrix as one undoable edit. Requires the same recipe, reviewToken and expectedVersion. Any failure rolls back the entire matrix.',
  { ...shape, reviewToken: tokenSchema },
  { ...example, reviewToken: '0'.repeat(64), expectedVersion: 1 },
  (ctx, o) => {
    check(o.expectedVersion !== undefined, 'Pass expectedVersion from character.preview_variants', 'CONFLICT')
    check(o.reviewToken === reviewToken(ctx, o), 'Variant recipe or project changed since preview', 'CONFLICT')
    return build(ctx, o, false)
  })
