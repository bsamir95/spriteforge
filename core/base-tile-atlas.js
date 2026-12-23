import { bitmap, blit, check } from './raster.js'
import {normalizeVariantDistribution} from './quiet-variant-distribution.js'
import { layout, roundedDistance } from './terrain.js'
import { normalizeOrganicBoundary, organicBoundaryMask, validateOrganicPalette } from './organic-boundary.js'

const size = 32
const last = size - 1
const blob = layout('blob47')
const straightMasks = [55, 110, 155, 205]
const offset = (x, y) => (y * size + x) * 4

export function repairBaseTile(tile, label) {
  check(tile.w === size && tile.h === size, label + ' must be 32×32')
  for (let i = 3; i < tile.data.length; i += 4)
    check(tile.data[i] === 255, label + ' must be fully opaque')
  const data = Buffer.from(tile.data)
  let changedPixels = 0
  // Anchor the north and west borders. All four corners are one equivalence
  // class led by north-west. Only the bottom row and right column can change.
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (x !== last && y !== last) continue
    const dst = offset(x, y), src = offset(x % last, y % last)
    const pixel = tile.data.readUInt32BE(src)
    if (pixel !== data.readUInt32BE(dst)) {
      data.writeUInt32BE(pixel, dst)
      changedPixels++
    }
  }
  return { image: { ...tile, data }, changedPixels }
}

function validate(tile, label, palette) {
  check(tile.w === size && tile.h === size, label + ' must be 32×32')
  for (let i = 0; i < tile.data.length; i += 4) {
    check(tile.data[i + 3] === 255, label + ' must be fully opaque')
    palette.add(tile.data.readUIntBE(i, 3))
    check(palette.size <= 64, 'Both base tiles combined must use at most 64 colors')
  }
  const at = (x, y) => tile.data.readUInt32BE(offset(x,y))
  for (let i = 0; i < size; i++) {
    check(at(i, 0) === at(i, last), label + ': north/south edges differ at pixel ' + (i + 1))
    check(at(0, i) === at(last, i), label + ': west/east edges differ at pixel ' + (i + 1))
  }
}

function composite(mask, foreground, background, variant = 0, boundary) {
  const result = bitmap(size,size)
  const organic=boundary&&organicBoundaryMask(mask,foreground,background,boundary,variant)
  const contact=boundary?.contact?parseInt(boundary.contact.color.slice(1),16):null
  const accents=[null,contact,...['foreground','background'].map(role=>boundary?.contactProfile?.[role]?parseInt(boundary.contactProfile[role].color.slice(1),16):null)]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const edge = [y, last - x, last - y, x]
    const taper = Math.min(1, Math.min(...edge) / 5)
    let distance = roundedDistance(mask, edge, size, 'blob47')
    if (!organic && variant && mask !== 255) distance += taper * (1.8 * Math.sin(x * .53 + y * .47 + mask * .3))
    const tile = (organic ? organic.bits[y*size+x] : distance >= 0) ? foreground : background
    const dst = offset(x,y)
    let src = dst
    if (variant && mask === 255 && taper === 1) {
      // Two sparse patches redistribute nearby existing colors instead of
      // tinting the interior or stretching the whole texture across a join.
      const cx = variant === 1 ? 10 : 22, cy = variant === 1 ? 12 : 19
      const dx = x - cx, dy = y - cy
      if (dx * dx + dy * dy < 47 && (x * 13 + y * 17) % 7 < 3) src = offset(x + (variant === 1 ? 1 : -1), y)
    }
    if(organic?.accents[y*size+x])result.data.writeUInt32BE(accents[organic.accents[y*size+x]]*256+255,dst)
    else tile.data.copy(result.data,dst,src,src+4)
  }
  return result
}

export function validateBaseTextureFamilies(foreground,background,{foregroundVariants=[],backgroundVariants=[]}={}){
  const palette = new Set()
  validate(foreground, 'Foreground tile', palette)
  validate(background, 'Background tile', palette)
  check(!foreground.data.equals(background.data), 'Foreground and background tiles must differ')
  check(foregroundVariants.length <= 3 && backgroundVariants.length <= 3, 'Use at most three additional base tiles per material')
  for (const [label, base, choices] of [['Foreground', foreground, foregroundVariants], ['Background', background, backgroundVariants]]) {
    const seen = [base]
    for (const [index, choice] of choices.entries()) {
      validate(choice, label + ' alternative ' + (index + 1), palette)
      for (let i=0;i<size;i++) for (const [x,y] of [[i,0],[i,last],[0,i],[last,i]]) {
        check(choice.data.readUInt32BE(offset(x,y)) === base.data.readUInt32BE(offset(x,y)),
          label + ' alternative ' + (index + 1) + ' must match all canonical borders (pixel ' + x + ',' + y + ')')
      }
      check(!seen.some(tile => tile.data.equals(choice.data)), label + ' alternative ' + (index + 1) + ' duplicates an existing base tile')
      seen.push(choice)
    }
  }
  return palette
}

export function baseTileAtlas(foreground, background, { variants = false, foregroundVariants = [], backgroundVariants = [], boundary:boundaryInput, distribution:distributionInput,variantWeights:weightsInput } = {}) {
  validateBaseTextureFamilies(foreground,background,{foregroundVariants,backgroundVariants})
  const manual = foregroundVariants.length + backgroundVariants.length > 0
  const distribution=manual?(distributionInput??'neighbor'):distributionInput
  const variantWeights=normalizeVariantDistribution(distribution,weightsInput,foregroundVariants.length+1,backgroundVariants.length+1)
  const boundary=boundaryInput&&normalizeOrganicBoundary(boundaryInput)
  if(boundary)validateOrganicPalette(boundary,[foreground,...foregroundVariants],[background,...backgroundVariants])
  const atlas = bitmap(blob.columns * size, 7 * size)
  const add = (id, tile) => blit(atlas, tile, id % blob.columns * size, Math.floor(id / blob.columns) * size)
  const alternatives = []
  if (manual) for (const [mask, choices] of [[255, foregroundVariants], [null, backgroundVariants]]) {
    for (const tile of choices) {
      const tileId = 49 + alternatives.length
      add(tileId,tile)
      alternatives.push({mask,tileId})
    }
  }
  for (const [id, mask] of blob.masks.entries()) {
    const tile = composite(mask, foreground, background, 0, boundary)
    add(id,tile)
    if (variants && ((!manual && mask === 255) || straightMasks.includes(mask))) {
      const seen = [tile]
      for (let variant = 1; variant <= (mask === 255 ? 2 : 1) && alternatives.length < 7; variant++) {
        // Explicit artwork has priority. Spare straight-mask slots use a real
        // material alternative under the canonical mask, not a tiny warp.
        let alt
        if(manual){
          const front=[...foregroundVariants,foreground],back=[...backgroundVariants,background]
          const start=straightMasks.indexOf(mask)
          for(let shift=0;shift<front.length*back.length;shift++){
            const index=(start+shift)%(front.length*back.length)
            const candidate=composite(mask,front[index%front.length],back[Math.floor(index/front.length)],boundary?variant:0,boundary)
            if(!seen.some(other=>candidate.data.equals(other.data))){alt=candidate;break}
          }
          if(!alt)continue
        }else alt = composite(mask,foreground,background,variant,boundary)
        if (seen.some(other => alt.data.equals(other.data))) continue
        seen.push(alt)
        const tileId = 49 + alternatives.length
        add(tileId,alt)
        alternatives.push({ mask, tileId })
      }
    }
  }
  add(48,background)
  return { atlas, alternatives, ...(manual ? { distribution } : {}), ...(variantWeights ? {variantWeights} : {}), ...(boundary ? { boundary } : {}) }
}
