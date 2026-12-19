import { register, z, label, id, asset, int, unit, result, update } from './registry.js'
import { findAsset, editable, digest } from './store.js'
import { bitmap, blit, check, bounds, decode, png } from './raster.js'
import { documentSVG, svgRaster } from './illustration.js'
import { zip, jsonFile } from './pack.js'
import { familyStyles, styleId, familyLayers, familyPath, validFamilyPath, roleNames, familyColors, paletteRecipe, familyFinish, finishRecipe } from './style-family-schema.js'

const theme = {
  flat:    ['#bf866e', '#efcb9e', '#8b6054', '#5b8f78', '#41788a', '#704658', '#806f61', '#528164', '#94a96b', '#365e59', '#948f8d', '#cbc3af', '#696569'],
  cartoon: ['#e99469', '#ffdb9b', '#ab5362', '#78ad83', '#40778b', '#462e43', '#68424b', '#54895b', '#baca76', '#2f6858', '#9c8eae', '#e3c6b6', '#655b87'],
  wash:    ['#b27d6b', '#f5dfaf', '#867586', '#709e91', '#729bad', '#806b67', '#986c62', '#729182', '#aeb481', '#4f746f', '#95959d', '#d3cfc2', '#687381'],
  ink:     ['#d3c8aa', '#f2e8cb', '#8c847c', '#aaa48c', '#717878', '#26282e', '#3e4042', '#969482', '#c3bea1', '#6e7066', '#bab5aa', '#e8dec6', '#7b7a74'],
  neon:    ['#34285d', '#524296', '#1e1a42', '#29487d', '#14596c', '#73f6ec', '#f397e7', '#216655', '#3f736b', '#16464b', '#3f345d', '#55517b', '#281f43'],
}
const latestRevision = 2
const pigment = ['#b65038','#f3ca75','#88385c','#3c8e80','#3d7698','#543e59','#784d65',
  '#398771','#98b453','#526068','#828399','#d9c7b4','#5d627f']
const edge = { flat: 0, cartoon: 1.1, wash: .45, ink: 1.05, neon: 1.3 }
const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const covered = (r) => r !== 'ink' && r !== 'detail'

// Scaled analytic texture is reproducible, vector-only, and clipped by SVG shape.
function grainPattern(scale) {
  const specks = [[1,4,.55,.32],[3,8,.69,.40],[5,5,.75,.35],[3.3,2,.32,.41],[6.5,8,.64,.42],[7,2,.47,.29],[9,6,.49,.48],[8.4,9.3,.31,.53]].map(([x,y,rx,ry], i) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${i%2 ? '#fff5e0' : '#493647'}" opacity="${i%2 ? .30 : .26}"/>`,
  ).join('')
  return `<pattern id="style-grain" patternUnits="userSpaceOnUse" width="${10*scale}" height="${10*scale}" viewBox="0 0 10 10">${specks}</pattern>`
}
function washDefs(palette, scale) {
  const gradients = roleNames.filter(covered).map(r =>
    `<radialGradient id="wash-${r}" cx=".16" cy=".12" r=".93" fx=".02" fy=".02"><stop offset="0" stop-color="#fff2ce" stop-opacity=".55"/><stop offset=".38" stop-color="${palette[r]}" stop-opacity=".72"/><stop offset=".72" stop-color="${palette[r]}" stop-opacity=".94"/><stop offset="1" stop-color="${palette[r]}" stop-opacity=".86"/></radialGradient>`,
  ).join('')
  const specks = [[1,4,.55,.32],[3,8,.69,.40],[3.3,2,.32,.41],[5,5,.75,.35],[6.5,8,.64,.42],[7,2,.47,.29],[9,6,.55,.33],[8.4,9.3,.31,.35]].map(([x,y,rx,ry], i) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${i%2 ? '#fff5e0' : '#493647'}" opacity="${i%2 ? .30 : .26}"/>`,
  ).join('')
  return `<defs>${gradients}<pattern id="wash-grain" patternUnits="userSpaceOnUse" width="${10*scale}" height="${10*scale}" viewBox="0 0 10 10">${specks}<path d="M-2 8 Q3 7 6 11 M5 -1 Q7 2 11 2" fill="none" stroke="#ffead6" stroke-width=".5" stroke-opacity=".38"/></pattern></defs>`
}

const defaultsFor=(style,revision=latestRevision)=>Object.fromEntries(
  roleNames.map((r,i)=>[r,(style==='wash'&&revision>=2?pigment:theme[style])[i]]),
)
const paletteFor=(p,a,style)=>({...defaultsFor(style,a.styleFamily.revision),...p.styleFamilyPalettes?.[style]})
const finishKeys=['outline','shadow','texture']
const finishFor=(p,a,style)=>({...p.styleFamilyFinishes?.[style],...a?.styleFamily.finishes?.[style]})
const finishDefaults=(style,revision=latestRevision)=>style==='wash'&&revision>=2
  ? {outline:.47,shadow:0,texture:1} : {outline:edge[style],shadow:0,texture:0}
function gradientDefinition(id,{kind,coords,stops,transform},palette) {
  const tag=kind==='linear'?'linearGradient':'radialGradient'
  const names=kind==='linear'?['x1','y1','x2','y2']:['cx','cy','r','fx','fy']
  const coordinates=names.map((name,i)=>name+'="'+coords[i]+'"').join(' ')
  const matrix=transform?' gradientTransform="matrix('+transform.join(' ')+')"':''
  return '<'+tag+' id="'+id+'" '+coordinates+matrix+'>'+
    stops.map(s=>'<stop offset="'+s.offset+'" stop-color="'+palette[s.role]+'" stop-opacity="'+s.opacity+'"/>').join('')+
    '</'+tag+'>'
}
function effectDefinition(id,{clip,mask,blur,shadow,filterRegion}) {
  const region=box=>(box??[-.1,-.1,1.2,1.2]).map((v,i)=>['x','y','width','height'][i]+'="'+v+'"').join(' ')
  const defs=[], tags=[]
  if(blur||shadow){
    const primitive=shadow?`<feGaussianBlur in="SourceAlpha" stdDeviation="${shadow.softness}" result="soft"/>
      <feOffset in="soft" dx="${shadow.dx}" dy="${shadow.dy}" result="shifted"/>
      <feFlood flood-color="${shadow.color}" flood-opacity="${shadow.opacity}" result="pigment"/>
      <feComposite in="pigment" in2="shifted" operator="in" result="silhouette"/>
      <feMerge><feMergeNode in="silhouette"/><feMergeNode in="SourceGraphic"/></feMerge>`:
      `<feGaussianBlur stdDeviation="${blur}"/>`
    defs.push(`<filter id="${id}-blur" filterUnits="objectBoundingBox" ${region(filterRegion)}>${primitive}</filter>`)
    tags.push(`filter="url(#${id}-blur)"`)
  }
  if(clip){
    defs.push(`<clipPath id="${id}-clip" clipPathUnits="${clip.units}">`+
      clip.paths.map(p=>`<path d="${p.d}" clip-rule="${p.rule??'nonzero'}"/>`).join('')+'</clipPath>')
    tags.push(`clip-path="url(#${id}-clip)"`)
  }
  if(mask){
    defs.push(`<mask id="${id}-mask" maskUnits="objectBoundingBox" maskContentUnits="${mask.units}" mask-type="${mask.mode}" ${region(mask.region)}>`+
      mask.paths.map(p=>`<path d="${p.d}" fill-rule="${p.rule??'nonzero'}" fill="${p.color??'#ffffff'}" fill-opacity="${p.opacity??1}"/>`).join('')+'</mask>')
    tags.push(`mask="url(#${id}-mask)"`)
  }
  return {svg:defs.join(''),wrap:body=>tags.length?`<g ${tags.join(' ')}>${body}</g>`:body}
}
function paint(p,a,style,{raster=true}={}) {
  const textured = style === 'wash' && a.styleFamily.revision >= 2
  const finish = finishFor(p,a,style)
  const palette = paletteFor(p,a,style)
  const scale = Math.min(a.width,a.height) / 64
  const canvas = (s) => documentSVG(a.width, a.height, s, `0 0 ${a.width} ${a.height}`)
  const defs = (!textured && finish.texture ? '<defs>'+grainPattern(scale)+'</defs>' : '') +
    (style !== 'wash' ? '' : textured ? washDefs(palette, scale) : `<defs>${roleNames.filter(covered).map((r) =>
    `<linearGradient id="wash-${r}" x2="0.7" y2="1"><stop offset="0" stop-color="${palette.light}" stop-opacity=".86"/><stop offset=".39" stop-color="${palette[r]}"/><stop offset="1" stop-color="${palette[r]}" stop-opacity=".88"/></linearGradient>`,
  ).join('')}</defs>`)
  const definitions=new Map(), effectDefs=new Map()
  const layers = a.styleFamily.layers.map((layer) => {
    const used=new Set()
    const effectFor=effects=>{
      if(!effects)return body=>body
      const key=JSON.stringify(effects)
      if(!effectDefs.has(key))effectDefs.set(key,effectDefinition('family-effect-'+effectDefs.size,effects))
      const effect=effectDefs.get(key)
      used.add(effect.svg)
      return effect.wrap
    }
    const paths = layer.paths.map(({d,role,fillRule,gradient,effects,lettering}) => {
      let gradientId
      if(gradient&&covered(role)){
        const key=JSON.stringify([gradient.kind,gradient.coords,gradient.transform,gradient.stops.map(s=>[s.role,s.offset,s.opacity])])
        if(!definitions.has(key)){
          const id='authored-gradient-'+definitions.size
          definitions.set(key,{id,svg:gradientDefinition(id,gradient,palette)})
        }
        const entry=definitions.get(key)
        used.add(entry.svg)
        gradientId=entry.id
      }
      // The dark Neon body needs a luminous default label. Explicit project
      // overrides for the text's role still take precedence.
      const labelColor=style==='neon'&&role==='light'&&!p.styleFamilyPalettes?.neon?.light?palette.ink:palette[role]
      const fill = lettering ? labelColor : covered(role) ? palette[role] : 'none'
      const width = lettering ? 0 : covered(role) ? (finish.outline??edge[style]) : role === 'ink' ? 1.12 : .62
      const stroke = covered(role) ? style === 'neon' && role === 'accent' ? palette.detail : palette.ink : palette[role]
      const fillValue = gradientId ? `url(#${gradientId})` : style === 'wash' && covered(role) && !lettering ? `url(#wash-${role})` : fill
      const opacity = style === 'flat' && role === 'detail' ? .46 : style === 'wash' && role === 'detail' ? .50 : 1
      return {
        d, role, fillRule, gradientId, lettering, wrap:effectFor(effects), fill: fillValue, stroke: width ? stroke : 'none', width: width * scale, opacity,
      }
    })
    const shadows = finish.shadow ? paths.filter(p=>covered(p.role)&&!p.lettering).map(p=>p.wrap(
      `<path d="${p.d}"${p.fillRule==='evenodd'?' fill-rule="evenodd"':''} transform="translate(${1.35*scale} ${1.8*scale})" fill="${palette.ink}"/>`
    )).join(''):''
    const body = effectFor(layer.effects)((shadows?`<g opacity="${finish.shadow}">${shadows}</g>`:'')+paths.map((p) => {
      const rule=p.fillRule==='evenodd'?' fill-rule="evenodd"':''
      const glow = style === 'neon' && p.width > 0 ? `<path d="${p.d}" fill="none" stroke="${p.stroke}" stroke-width="${p.width+2.3*scale}" stroke-opacity=".18"/>` : ''
      if (textured && covered(p.role) && !p.gradientId && !p.lettering) return p.wrap([
        `<path d="${p.d}"${rule} fill="${p.fill}" stroke="${palette[p.role]}" stroke-width="${1.3*scale}" stroke-opacity=".27"/>`,
        finish.texture===0 ? '' : `<path d="${p.d}"${rule} fill="url(#wash-grain)" stroke="none"${finish.texture===undefined?'':` opacity="${finish.texture}"`}/>`,
        (finish.outline??.47)===0 ? '' : `<path d="${p.d}" fill="none" stroke="${palette.ink}" stroke-width="${(finish.outline??.47)*scale}" stroke-opacity=".42"/>`,
      ].join(''))
      const grain=!textured&&finish.texture&&covered(p.role)&&!p.lettering?
        `<path d="${p.d}"${rule} fill="url(#style-grain)" opacity="${finish.texture}"/>`:''
      return p.wrap(glow + `<path d="${p.d}"${rule} fill="${p.fill}" stroke="${p.stroke}" stroke-width="${p.width}" opacity="${p.opacity}" stroke-linejoin="round" stroke-linecap="round"/>`+grain)
    }).join(''))
    if(!raster)return {name:layer.name,body}
    const svg = canvas(defs + (used.size?'<defs>'+[...used].join('')+'</defs>':'') + body)
    return {...layer, body, svg, image:svgRaster(svg)}
  })
  const shared=[...definitions.values(),...effectDefs.values()]
  const svg=canvas(defs + (shared.length?'<defs>'+shared.map(g=>g.svg).join('')+'</defs>':'') +
    layers.map(l=>`<g><title>${escape(l.name)}</title>${l.body}</g>`).join(''))
  if(!raster)return {svg}
  const image = bitmap(a.width,a.height)
  for (const l of layers) blit(image,l.image)
  check(bounds(image), 'No visible shape in the canvas')
  return { image, layers, svg }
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
const inspect = (a) => ({assetId:a.id,width:a.width,height:a.height,pivot:a.pivot,activeStyle:a.styleFamily.activeStyle,rendererRevision:a.styleFamily.revision,latestRendererRevision:latestRevision,styles:familyStyles,roles:roleNames,layers:a.styleFamily.layers})
function family(p,id) {
  const a=findAsset(p,id)
  check(a.styleFamily,'This asset has no linked styles')
  return a
}
const point=z.tuple([unit,unit])
function create(c,o,{source}={}) {
  const styleFamily={revision:latestRevision,activeStyle:o.style,layers:o.layers}
  const rendered=paint(c.p,{...o,styleFamily},o.style)
  const a=c.store.add(c.p,o.name,o.category??'Items',rendered.layers,{
    styleFamily, pivot:o.pivot, anchor:o.anchor??o.pivot, source:'Linked vector styles',
    provenance:source?'Derived from an existing vector drawing':o.origin==='svg'?'Imported SVG geometry':'Authored shared geometry',
    references:source?[source.id]:[], perspective:source?.perspective??c.p.style.perspective,
  })
  materialize(c,a,o.style,rendered,a.layers)
  return {...result(a),...inspect(a)}
}
register('style_family.create','Create a draw-once style family from named vector layers and semantic roles. No AI or template.',{
  name:label,width:int(16,512).default(64),height:int(16,512).default(64),pivot:point.default([.5,.875]),
  category:label.optional(),style:styleId.default('cartoon'),layers:familyLayers,origin:z.literal('svg').optional(),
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
    materialize(c,a,style,paint(c.p,a,style),a.layers)
    return {...update(a),...inspect(a)}
  },
)
register('style_family.activate','Make one linked style the visible style on the main canvas.',{...asset,style:styleId},
  {assetId:'workshop',style:'cartoon'},(c,o)=>{
    const a=family(c.p,o.assetId)
    editable(a)
    materialize(c,a,o.style,paint(c.p,a,o.style),a.layers)
    return {...update(a),...inspect(a)}
  })

register('style_family.fork_raster',
  'Open one linked style as an independent, layered raster draft for painting and animation. The family is unchanged.',
  {...asset,style:styleId.optional(),name:label.optional()},
  {assetId:'workshop',style:'wash'},(c,o)=>{
    const source=family(c.p,o.assetId)
    const style=o.style??source.styleFamily.activeStyle
    const {label:styleLabel}=familyStyles.find(row=>row.id===style)
    const suffix=' / '+styleLabel+' raster'
    const {layers}=paint(c.p,source,style)
    const draft=c.store.add(c.p,o.name??source.name.slice(0,96-suffix.length)+suffix,source.category,layers,{
      pivot:source.pivot,anchor:source.anchor,perspective:source.perspective,
      pixelScale:source.pixelScale,worldScale:source.worldScale,tileSize:source.tileSize,
      license:source.license,description:source.description,tags:source.tags,
      source:'Linked style raster copy',
      provenance:'Raster copy of '+source.id+' / '+style+' (renderer '+source.styleFamily.revision+')',
      references:[source.id],
      ...(source.collision ? {collision:source.collision} : {}),
    })
    return result(draft)
  })

// The preview cache is keyed by every input to the pixels, never by mutable asset ID.
const previewCache=new Map()
const maxPreviewBytes=4*1024*1024
let previewBytes=0
function cachedRaster(p,a,style) {
  const key=digest(JSON.stringify([a.width,a.height,a.styleFamily.revision,a.styleFamily.layers,style,paletteFor(p,a,style),finishFor(p,a,style)]))
  const hit=previewCache.get(key)
  if(hit!==undefined) {
    previewCache.delete(key)
    previewCache.set(key,hit)
    return hit
  }
  const {image}=paint(p,a,style)
  const data=png(image).toString('base64')
  const item={data,bounds:bounds(image)}
  if(data.length<=maxPreviewBytes) {
    while(previewCache.size>=30||previewBytes+data.length>maxPreviewBytes) {
      const oldest=previewCache.keys().next().value
      previewBytes-=previewCache.get(oldest).data.length
      previewCache.delete(oldest)
    }
    previewCache.set(key,item)
    previewBytes+=data.length
  }
  return item
}
export function styleFamilyRaster(p,a,style) {
  return decode(Buffer.from(cachedRaster(p,a,style).data,'base64'))
}
function outputFor(p,a,style,format='png') {
  const svg=format==='svg'
  const preview=cachedRaster(p,a,style)
  return {fileName:`${a.id}-${style}.${svg?'svg':'png'}`,style,
    mimeType:svg?'image/svg+xml':'image/png',data:svg?Buffer.from(paint(p,a,style,{raster:false}).svg).toString('base64'):preview.data,
    metadata:{assetId:a.id,style,width:a.width,height:a.height,pivot:a.pivot,anchor:a.anchor,revision:a.styleFamily.revision}}
}
function output(p,o) {
  const a=family(p,o.assetId)
  return outputFor(p,a,o.style??a.styleFamily.activeStyle,o.format)
}
register('style_family.previews','Render all five linked style previews from one revision without changing the project.',asset,
  {assetId:'workshop'},({p},o)=>{
    const a=family(p,o.assetId)
    return {assetId:a.id,items:familyStyles.map(({id})=>outputFor(p,a,id))}
  },'read')
register('style_family.preview','Render one linked style without writing project state.',{...asset,style:styleId.optional()},
  {assetId:'workshop',style:'flat'},({p},o)=>output(p,o),'read')
register('style_family.export','Export a linked style as transparent PNG or layered vector SVG without changing the active style.',{
  ...asset,style:styleId.optional(),format:z.enum(['png','svg']).default('png'),
},{assetId:'workshop',style:'flat',format:'svg'},({p},o)=>output(p,o),'read')

register('style_family.upgrade','Upgrade one linked family to the latest style rendering in an undoable edit.',asset,
  {assetId:'workshop'},(c,o)=>{
    const a=family(c.p,o.assetId)
    editable(a)
    check(a.styleFamily.revision<latestRevision,'This family already uses the latest renderer')
    a.styleFamily.revision=latestRevision
    const style=a.styleFamily.activeStyle
    materialize(c,a,style,paint(c.p,a,style),a.layers)
    return {...update(a),...inspect(a)}
  })

register('style_family.pack','Download all five linked styles as PNG and SVG, with common canvas and pivot metadata.',asset,
  {assetId:'workshop'},({p},o)=>{
    const a=family(p,o.assetId), files={}
    const styles=familyStyles.map(({id,label})=>{
      const preview=cachedRaster(p,a,id)
      const {svg}=paint(p,a,id,{raster:false})
      const pngPath=`png/${id}.png`, svgPath=`svg/${id}.svg`
      files[pngPath]=Buffer.from(preview.data,'base64')
      files[svgPath]=Buffer.from(svg)
      const finish=finishFor(p,a,id)
      return {id,label,png:pngPath,svg:svgPath,bounds:{...preview.bounds},palette:paletteFor(p,a,id),
        ...(Object.keys(finish).length?{finish}:{})}
    })
    const metadata={
      schema:'spriteforge.style-family-pack.v1',name:a.name,assetId:a.id,
      rendererRevision:a.styleFamily.revision,canvas:{width:a.width,height:a.height},
      pivot:{normalized:a.pivot,px:[a.pivot[0]*a.width,a.pivot[1]*a.height]},
      anchor:{normalized:a.anchor,px:[a.anchor[0]*a.width,a.anchor[1]*a.height]},
      styles,
    }
    files['asset.json']=jsonFile(metadata)
    const data=zip(files,{mtime:new Date(2000,0,1,0,0,0)})
    return {data:data.toString('base64'),fileName:`${a.id}-linked-styles.zip`,mimeType:'application/zip',metadata}
  },'read')

const describePalette=p=>({styles:familyStyles.map(s=>({
  ...s,defaults:defaultsFor(s.id),colors:{...defaultsFor(s.id),...p.styleFamilyPalettes?.[s.id]},
  overrides:p.styleFamilyPalettes?.[s.id]??{},
})),roles:roleNames})

function replaceProjectLook(c,palettes,finishes=c.p.styleFamilyFinishes??{}) {
  const linked=Object.values(c.p.assets).filter(a=>a.styleFamily)
  const current=c.p.styleFamilyPalettes??{}
  const oldFinish=c.p.styleFamilyFinishes??{}
  const changed=new Set(familyStyles.map(s=>s.id).filter(style=>roleNames.some(role=>
    (current[style]?.[role]??null)!==(palettes[style]?.[role]??null))||finishKeys.some(key=>oldFinish[style]?.[key]!==finishes[style]?.[key])))
  // A review approval cannot be bypassed by editing an off-canvas style for that family.
  if(changed.size) check(!linked.some(a=>a.approved),'A linked style family is approved. Reopen its review before changing project palettes.','APPROVED')
  c.p.styleFamilyPalettes=palettes
  if(Object.keys(finishes).length) c.p.styleFamilyFinishes=finishes
  else delete c.p.styleFamilyFinishes
  let updated=0
  for(const a of linked) {
    const style=a.styleFamily.activeStyle
    if(changed.has(style)) {materialize(c,a,style,paint(c.p,a,style),a.layers); update(a); updated++}
  }
  return {...describePalette(c.p),updated}
}
register('style_family.palette','Read the built-in and saved project paint roles for every linked style.',{}, {},
  ({p})=>describePalette(p),'read')
register('style_family.palette_set','Replace one style’s project color overrides; every linked asset uses them. Undo restores the project.',{
  style:styleId, colors:familyColors,
},{style:'cartoon',colors:{base:'#bb754e'}},(c,o)=> {
  const palettes={...c.p.styleFamilyPalettes}
  if(Object.keys(o.colors).length)palettes[o.style]=o.colors
  else delete palettes[o.style]
  return replaceProjectLook(c,palettes)
})
register('style_family.palette_export','Export project linked style color overrides as a reusable JSON recipe.',{}, {},({p})=> {
  const recipe={schema:'spriteforge.linked-palettes.v1',palettes:p.styleFamilyPalettes??{}}
  return {data:Buffer.from(jsonFile(recipe)).toString('base64'),mimeType:'application/json',
    fileName:'spriteforge-linked-palettes.json',recipe}
},'read')
register('style_family.palette_import','Replace linked style color overrides with a reusable project recipe in one undoable commit.',{
  recipe:paletteRecipe,
},{recipe:{schema:'spriteforge.linked-palettes.v1',palettes:{flat:{base:'#bb754e'}}}},
  (c,o)=>replaceProjectLook(c,o.recipe.palettes))

const describeFinish=(p,a)=>({assetId:a?.id,roles:roleNames,styles:familyStyles.map(s=>({
  ...s,defaults:finishDefaults(s.id,a?.styleFamily.revision),
  recipeName:p.styleFamilyRecipeNames?.[s.id]??s.label,
  defaultColors:defaultsFor(s.id,a?.styleFamily.revision),
  colorOverrides:p.styleFamilyPalettes?.[s.id]??{},
  project:p.styleFamilyFinishes?.[s.id]??{},local:a?.styleFamily.finishes?.[s.id]??{},
}))})
register('style_family.look','Inspect project paint recipes and optional per-asset style finish overrides.',
  {assetId:id.optional()},{},({p},o)=>describeFinish(p,o.assetId?family(p,o.assetId):null),'read')

const recipeExample={schema:'spriteforge.linked-style-recipe.v1',name:'Coastal ink',style:'ink',
  colors:{ink:'#28342b'},finish:{outline:.65,shadow:.15,texture:.2}}
register('style_family.recipe_apply','Apply a named paint-and-finish recipe to one project style for every linked asset. One Undo restores it.',
  {recipe:finishRecipe},{recipe:recipeExample},(c,{recipe})=>{
    const palettes={...c.p.styleFamilyPalettes},finishes={...c.p.styleFamilyFinishes}
    if(Object.keys(recipe.colors).length)palettes[recipe.style]=recipe.colors
    else delete palettes[recipe.style]
    if(Object.keys(recipe.finish).length)finishes[recipe.style]=recipe.finish
    else delete finishes[recipe.style]
    replaceProjectLook(c,palettes,finishes)
    c.p.styleFamilyRecipeNames={...c.p.styleFamilyRecipeNames,[recipe.style]:recipe.name}
    return {...describeFinish(c.p,null),name:recipe.name}
  })
register('style_family.recipe_export','Export one project style as a reusable named palette-and-finish JSON recipe.',
  {style:styleId,name:label.optional()},{style:'ink',name:'Coastal ink'},({p},o)=>{
    const recipe={schema:recipeExample.schema,name:o.name??p.styleFamilyRecipeNames?.[o.style]??familyStyles.find(s=>s.id===o.style).label,
      style:o.style,colors:p.styleFamilyPalettes?.[o.style]??{},
      finish:p.styleFamilyFinishes?.[o.style]??{}}
    return {fileName:'spriteforge-'+o.style+'-recipe.json',mimeType:'application/json',
      data:Buffer.from(jsonFile(recipe)).toString('base64'),recipe}
  },'read')
register('style_family.finish_set','Set only one asset’s finish for one style; missing keys inherit. Shared geometry stays linked.',
  {...asset,style:styleId,finish:familyFinish},{assetId:'workshop',style:'ink',finish:{outline:.6}},(c,o)=>{
    const a=family(c.p,o.assetId)
    editable(a)
    const finishes={...a.styleFamily.finishes}
    if(Object.keys(o.finish).length)finishes[o.style]=o.finish
    else delete finishes[o.style]
    if(Object.keys(finishes).length)a.styleFamily.finishes=finishes
    else delete a.styleFamily.finishes
    if(a.styleFamily.activeStyle===o.style)materialize(c,a,o.style,paint(c.p,a,o.style),a.layers)
    return {...update(a),...describeFinish(c.p,a)}
  })
