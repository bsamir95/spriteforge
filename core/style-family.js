import { register, z, label, id, asset, int, unit, result, update } from './registry.js'
import { findAsset, editable } from './store.js'
import { bitmap, blit, check, bounds, png } from './raster.js'
import { documentSVG, svgRaster } from './illustration.js'
import { familyStyles, styleId, familyLayers, familyPath, validFamilyPath, roleNames } from './style-family-schema.js'

const theme = {
  flat:    ['#bf866e', '#efcb9e', '#8b6054', '#5b8f78', '#41788a', '#704658', '#806f61', '#528164', '#94a96b', '#365e59', '#948f8d', '#cbc3af', '#696569'],
  cartoon: ['#e99469', '#ffdb9b', '#ab5362', '#78ad83', '#40778b', '#462e43', '#68424b', '#54895b', '#baca76', '#2f6858', '#9c8eae', '#e3c6b6', '#655b87'],
  wash:    ['#b27d6b', '#f5dfaf', '#867586', '#709e91', '#729bad', '#806b67', '#986c62', '#729182', '#aeb481', '#4f746f', '#95959d', '#d3cfc2', '#687381'],
  ink:     ['#d3c8aa', '#f2e8cb', '#8c847c', '#aaa48c', '#717878', '#26282e', '#3e4042', '#969482', '#c3bea1', '#6e7066', '#bab5aa', '#e8dec6', '#7b7a74'],
  neon:    ['#34285d', '#524296', '#1e1a42', '#29487d', '#14596c', '#73f6ec', '#f397e7', '#216655', '#3f736b', '#16464b', '#3f345d', '#55517b', '#281f43'],
}
const edge = { flat: 0, cartoon: 1.1, wash: .45, ink: 1.05, neon: 1.3 }
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const covered = (r) => r !== 'ink' && r !== 'detail'

function paint(a, style) {
  const palette = Object.fromEntries(roleNames.map((r, i) => [r, theme[style][i]]))
  const scale = Math.min(a.width,a.height) / 64
  const canvas = (s) => documentSVG(a.width, a.height, s, `0 0 ${a.width} ${a.height}`)
  const defs = style !== 'wash' ? '' : `<defs>${roleNames.filter(covered).map((r) =>
    `<linearGradient id="wash-${r}" x2="0.7" y2="1"><stop offset="0" stop-color="${palette.light}" stop-opacity=".86"/><stop offset=".39" stop-color="${palette[r]}"/><stop offset="1" stop-color="${palette[r]}" stop-opacity=".88"/></linearGradient>`,
  ).join('')}</defs>`
  const layers = a.styleFamily.layers.map((layer) => {
    const paths = layer.paths.map(({id,d,role}) => {
      const fill = covered(role) ? palette[role] : 'none'
      const width = covered(role) ? edge[style] : role === 'ink' ? 1.12 : .62
      const stroke = covered(role) ? style === 'neon' && role === 'accent' ? palette.detail : palette.ink : palette[role]
      const fillValue = style === 'wash' && covered(role) ? `url(#wash-${role})` : fill
      const opacity = style === 'flat' && role === 'detail' ? .46 : style === 'wash' && role === 'detail' ? .50 : 1
      return {
        id, d, fill: fillValue, stroke: width ? stroke : 'none', width: width * scale, opacity,
      }
    })
    const body = paths.map((p) => {
      const glow = style === 'neon' && p.width > 0 ? `<path d="${p.d}" fill="none" stroke="${p.stroke}" stroke-width="${p.width+2.3*scale}" stroke-opacity=".18"/>` : ''
      return glow + `<path d="${p.d}" fill="${p.fill}" stroke="${p.stroke}" stroke-width="${p.width}" opacity="${p.opacity}" stroke-linejoin="round" stroke-linecap="round"/>`
    }).join('')
    const svg = canvas(defs + body)
    return {...layer, body, svg, image:svgRaster(svg)}
  })
  const image = bitmap(a.width,a.height)
  for (const l of layers) blit(image,l.image)
  check(bounds(image), 'No visible shape in the canvas')
  return { image, layers, svg:canvas(defs + layers.map(l=>`<g><title>${escape(l.name)}</title>${l.body}</g>`).join('')) }
}
function materialize({store}, a, style, rendered, previous) {
  a.styleFamily.activeStyle=style
  a.layers=rendered.layers.map((row,i)=>{
    const l=previous?.[i] ?? store.layer(row.name,row.image)
    l.pixels=store.put(row.image)
    // Preserve editable vector output in normal Studio SVG export as well.
    l.vector={blob:store.put({data:Buffer.from(row.svg)}),original:l.pixels}
    return l
  })
}
const inspect = (a) => ({assetId:a.id,width:a.width,height:a.height,pivot:a.pivot,activeStyle:a.styleFamily.activeStyle,styles:familyStyles,roles:roleNames,layers:a.styleFamily.layers})
function family(p,id) {
  const a=findAsset(p,id)
  check(a.styleFamily,'This asset has no linked styles')
  return a
}
const point=z.tuple([unit,unit])
function create(c,o,{source}={}) {
  const styleFamily={revision:1,activeStyle:o.style,layers:o.layers}
  const rendered=paint({...o,styleFamily},o.style)
  const a=c.store.add(c.p,o.name,o.category??'Items',rendered.layers,{
    styleFamily, pivot:o.pivot, anchor:o.anchor??o.pivot, source:'Linked vector styles',
    provenance:source?'Derived from an existing vector drawing':'Authored shared geometry',
    references:source?[source.id]:[], perspective:source?.perspective??c.p.style.perspective,
  })
  materialize(c,a,o.style,rendered,a.layers)
  return {...result(a),...inspect(a)}
}
register('style_family.create','Create a draw-once style family from named vector layers and semantic roles. No AI or template.',{
  name:label,width:int(16,512).default(64),height:int(16,512).default(64),pivot:point.default([.5,.875]),
  category:label.optional(),style:styleId.default('cartoon'),layers:familyLayers,
},{name:'Workshop',layers:[{name:'Wall',paths:[{id:'wall',role:'base',d:'M10 10 H40 V40 H10 Z'}]}]},create)

register('style_family.adopt','Create a new linked style asset from compatible plain vector layers. The original is unchanged.',{
  ...asset,name:label.optional(),style:styleId.default('cartoon'),
},{assetId:'workshop'},(c,o)=>{
  const source=findAsset(c.p,o.assetId)
  check(!source.styleFamily && source.width>=16 && source.width<=512 && source.height>=16 && source.height<=512 &&
    source.frames.length===1 && !Object.keys(source.frames[0].overrides).length && !source.frames[0].layerOrder &&
    !source.skeleton&&!source.rigs?.length,
  'Choose a static plain-vector drawing (16–512 px)')
  const layers=source.layers.filter(l=>l.visible&&(l.vector||bounds(c.store.layerPixels(source,l,{})))).map((l,i)=>{
    check(l.vector?.paths?.length && l.vector.original===l.pixels && !l.mask && !l.x && !l.y && !l.attachment &&
      l.opacity===1 && l.blend==='normal','Remove painted, transformed, blended, or masked layers before adoption')
    return {name:l.name,paths:l.vector.paths.map((p,k)=>{
      check(validFamilyPath(p.d) && p.opacity===1,'This path uses options not supported by linked styles')
      const tone=p.fill==='none'?'detail':p.fill
      let role='base'
      if(tone==='detail') role='detail'
      else {
        const [r,g,b]=tone.slice(1,7).match(/../g).map(x=>parseInt(x,16))
        const l=(r+g+b)/3
        role=l>201?'light':l<104?'shade':b>r*1.07?'glass':g>r*1.08?'accent':'base'
      }
      return {id:`shape-${i+1}-${k+1}`,role,d:p.d}
    })}
  })
  return create(c,{
    name:o.name??(source.name.slice(0,78)+' / linked styles'),width:source.width,height:source.height,
    pivot:source.pivot, anchor:source.anchor, category:source.category, style:o.style,layers:familyLayers.parse(layers),
  },{source})
})
register('style_family.inspect','Read shared vector geometry and the five style options.',asset,{assetId:'workshop'},
  ({p},o)=>inspect(family(p,o.assetId)), 'read')
register('style_family.edit','Change one shape in all style variants in one undoable revision.',
  {...asset,pathId:id,d:familyPath.optional(),role:z.enum(roleNames).optional()},
  {assetId:'workshop',pathId:'wall',d:'M12 10 H40 V40 H12 Z'},
  (c,o)=>{
    const a=family(c.p,o.assetId)
    editable(a)
    const path=a.styleFamily.layers.flatMap(x=>x.paths).find(x=>x.id===o.pathId)
    check(path,'Shape not found','NOT_FOUND')
    check(o.d!==undefined||o.role!==undefined,'Provide changed geometry or color role')
    if(o.d!==undefined)path.d=o.d
    if(o.role!==undefined)path.role=o.role
    const style=a.styleFamily.activeStyle
    materialize(c,a,style,paint(a,style),a.layers)
    return {...update(a),...inspect(a)}
  },
)
register('style_family.activate','Make one linked style the visible style on the main canvas.',{...asset,style:styleId},
  {assetId:'workshop',style:'cartoon'},(c,o)=>{
    const a=family(c.p,o.assetId)
    editable(a)
    materialize(c,a,o.style,paint(a,o.style),a.layers)
    return {...update(a),...inspect(a)}
  })

function output(p,o) {
  const a=family(p,o.assetId)
  const style=o.style??a.styleFamily.activeStyle
  const r=paint(a,style)
  const svg=o.format==='svg'
  return {fileName:`${a.id}-${style}.${svg?'svg':'png'}`,
    mimeType:svg?'image/svg+xml':'image/png',data:(svg?Buffer.from(r.svg):png(r.image)).toString('base64'),
    metadata:{assetId:a.id,style,width:a.width,height:a.height,pivot:a.pivot,anchor:a.anchor,revision:a.styleFamily.revision}}
}
register('style_family.preview','Render one linked style without writing project state.',{...asset,style:styleId.optional()},
  {assetId:'workshop',style:'flat'},({p},o)=>output(p,o),'read')
register('style_family.export','Export a linked style as transparent PNG or layered vector SVG without changing the active style.',{
  ...asset,style:styleId.optional(),format:z.enum(['png','svg']).default('png'),
},{assetId:'workshop',style:'flat',format:'svg'},({p},o)=>output(p,o),'read')
