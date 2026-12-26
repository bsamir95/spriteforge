import { t as translate,errorText } from './i18n.js'

export function supportsAdaptivePalette(asset){
  return Boolean(asset&&asset.frames?.length&&asset.width<=256&&asset.height<=256&&asset.width*asset.height*asset.frames.length<=4_194_304&&asset.width*asset.height*asset.frames.length*Math.max(1,asset.layers.length)<=64_000_000&&
    !asset.grid&&!asset.atlasId&&!asset.tileset&&!asset.sceneStage&&!asset.styleFamily&&!asset.directionSet&&!asset.direction&&!asset.terrainPath&&!asset.buildingConstruction&&!asset.modularComponent)
}
export function supportsGroupPalette(asset){
  return Boolean(supportsAdaptivePalette(asset)&&asset.frames.length===1&&!asset.skeleton&&!asset.rigs?.length&&
    asset.layers?.every(l=>!l.vector&&!l.attachment))
}
// Existing workflow.batch: all outputs are separate drafts; no original
// assets or project profile is changed. Unchanged group members still receive
// a copy so the artist can keep one coherent reviewed set.
export function groupPaletteCopySteps(plan){
  if(!plan||!Array.isArray(plan.targets)||plan.targets.length<2||plan.targets.length>8||
    !Array.isArray(plan.mapping)||!plan.mapping.length||plan.mapping.length>256)
    throw Error('No supported group copy plan.')
  return plan.targets.flatMap((a,i)=>{
    const as='paletteCopy'+i
    const duplicate={tool:'asset.duplicate',as,args:{assetId:a.assetId,name:a.name.slice(0,72)+' palette copy'}}
    return a.changedPixels?[duplicate,{tool:'palette.map_layers',args:{
      assetId:'$'+as+'.assetId',layerIds:[a.layerId],mapping:plan.mapping,respectProtectedRegions:true
    }}]:[duplicate]
  })
}
export function openAdaptivePalette({asset,assets=[],style,api,change,getVersion,sameTarget,t=translate}){
  if(!supportsAdaptivePalette(asset))return
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const field=(key,control)=>{const label=el('label',key);label.className='control';control.setAttribute('aria-label',t(key));label.append(control);return label}
  const dialog=el('dialog'),body=el('section'),status=el('p'),summary=el('p'),details=el('p'),mapping=el('div'),swatches=el('div')
  dialog.className='modular-dialog pixel-refinement-dialog adaptive-palette-dialog'
  dialog.setAttribute('aria-label',t('Adaptive shared palette'))
  body.className='modular-work';status.setAttribute('role','status')
  status.className='modular-status';swatches.className='adaptive-palette-swatches';mapping.className='adaptive-palette-mapping'
  const limit=Object.assign(el('input'),{type:'number',value:'12',min:2,max:64,step:1,required:true})
  const pins=Object.assign(el('input'),{type:'text',placeholder:'#RRGGBB, #RRGGBB',maxLength:640})
  const bake=Object.assign(el('input'),{type:'checkbox'})
  const frame=el('select'),zoom=el('select')
  asset.frames.forEach((f,i)=>frame.append(new Option(t('Frame {number}',{number:i+1})+(f.tag?' · '+f.tag:''),String(i))))
  for(const z of [1,2,4,8])zoom.append(new Option(z+'×',String(z)))
  const name=Object.assign(el('input'),{type:'text',maxLength:96,value:(asset.name.slice(0,69)+' · '+t('Reduced palette')).slice(0,96),required:true})
  const group=el('details'),groupList=el('div'),groupScope=el('p'),groupRows=el('section'),companionChoices=[]
  groupRows.setAttribute('aria-label',t('Per-asset palette review'))
  groupRows.hidden=true;groupScope.hidden=true
  groupScope.className='muted'
  groupScope.textContent=t('Group preview is read-only. Larger images may dominate the alpha-weighted color fit. Eligible flat raster groups can save separate copies after every native preview; other groups show active sprite pixels and per-asset errors only.')
  const available=supportsGroupPalette(asset)?assets.filter(a=>a.id!==asset.id&&supportsGroupPalette(a)):[]
  group.hidden=!available.length
  groupList.style.cssText='display:grid;gap:4px;max-height:180px;overflow:auto;margin:8px 0'
  const groupToggle=el('summary','Review with other sprites');groupToggle.style.cssText='min-height:44px;padding:8px 0;overflow-wrap:anywhere'
  group.append(groupToggle,el('p','Choose up to seven other standalone static raster assets. Layered assets are reviewed as visible composites, without changing or flattening any source.'),groupList)
  for(const a of available){
    const choice=Object.assign(el('input'),{type:'checkbox',value:a.id})
    choice.dataset.companionAssetId=a.id
    const label=el('label');label.className='toggle';label.style.cssText='min-height:44px;overflow-wrap:anywhere'
    label.append(choice,document.createTextNode(a.name+' · '+a.width+'×'+a.height))
    groupList.append(label);companionChoices.push(choice)
  }
  const companions=()=>companionChoices.filter(n=>n.checked).map(n=>n.value).sort()
  const pictures=el('div');pictures.className='refinement-pictures';pictures.hidden=true
  const before=el('img'),after=el('img')
  before.alt=t('Original palette frame');after.alt=t('Reduced palette frame')
  function figure(image,key){const f=el('figure'),scroll=el('div');scroll.className='refinement-image-scroll';scroll.append(image);f.append(el('figcaption',key),scroll);return f}
  const bFig=figure(before,'Original palette frame'),aFig=figure(after,'Reduced palette frame')
  pictures.append(bFig,aFig)
  const sample=el('canvas');sample.width=asset.width;sample.height=asset.height
  const colors=()=>pins.value.trim()?pins.value.trim().split(/[\s,;]+/).filter(Boolean).map(c=>c.toLowerCase()):[]
  let review=null,groupCommit=null,busy=false,sampleReady=false
  const verify=()=>{if(!sameTarget())throw Error(t('Project or asset changed; reopen palette refinement.'))}
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.onclick=fn;return n}
  const clearResult=({keepSource=false}={})=>{
    review=null;groupCommit=null;groupApply.disabled=true;groupApply.hidden=true;apply.disabled=true;aFig.hidden=true;after.removeAttribute('src');summary.textContent='';details.textContent='';mapping.replaceChildren();swatches.replaceChildren();groupRows.replaceChildren();groupRows.hidden=true
    if(!keepSource){sampleReady=false;before.removeAttribute('src');pictures.hidden=true}
  }
  const invalidate=()=>{clearResult({keepSource:true});status.textContent=t('Settings changed. Review the palette again.')}
  async function run(fn){if(busy)return;busy=true;body.inert=true;dialog.setAttribute('aria-busy','true')
    try{verify();await fn()}catch(e){if(dialog.open){clearResult({keepSource:true});status.textContent=errorText(e)}}
    finally{busy=false;body.inert=false;dialog.removeAttribute('aria-busy')}
  }
  const createPreview=button('Preview shared palette',()=>void run(async()=>{
    clearResult();status.textContent=''
    if(!limit.reportValidity())return
    const pinnedColors=colors()
    if(pinnedColors.some(c=>!/^#[a-f0-9]{6}$/.test(c))||new Set(pinnedColors).size!==pinnedColors.length)throw Error(t('Enter unique six-digit hex colors to pin.'))
    if(pinnedColors.length>Number(limit.value))throw Error(t('Pinned colors exceed the requested palette limit.'))
    if(style.locked&&pinnedColors.some(c=>!style.palette.some(p=>p.toLowerCase()===c)))throw Error(t('Pinned colors must belong to the locked project palette.'))
    const companionAssetIds=companions(),groupMode=companionAssetIds.length>0
    const args={assetId:asset.id,maxColors:Number(limit.value),pinnedColors,previewFrame:Number(frame.value),
      acknowledgeRasterBake:groupMode?false:bake.checked,expectedVersion:getVersion(),...(groupMode?{companionAssetIds}:{})}
    const {result:r,version}=await api('pixel_refinement.palette_preview',args)
    if(!dialog.open)return;verify()
    if(version!==getVersion())throw Error(t('Project changed; preview the palette again.'))
    before.src='data:image/png;base64,'+r.before;after.src='data:image/png;base64,'+r.data
    pictures.hidden=false;aFig.hidden=false;resize()
    await before.decode();if(!dialog.open)return
    const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,sample.width,sample.height);ctx.drawImage(before,0,0,sample.width,sample.height);sampleReady=true
    const m=r.metrics
    const distanceText=row=>t('OKLab × 100 distance · Mean: {mean} · P95: {p95} · Max: {max}',{mean:Number(row.meanDeltaE).toFixed(2),p95:Number(row.p95DeltaE).toFixed(2),max:Number(row.maxDeltaE).toFixed(2)})
    if(groupMode){
      if(!r.groupReview?.readOnly)throw Error(t('Group review did not return a read-only plan.'))
      summary.textContent=t('{before} → {after} shared colors · {changed} changed pixels · {assets} sprites',{before:m.sourceColors,after:m.outputColors,changed:m.changedPixels,assets:r.groupReview.assets.length})
      groupRows.hidden=false;groupRows.append(el('h3','Per-asset palette review'))
      const rowCards=new Map()
      for(const row of r.groupReview.assets){
        const card=el('div');card.dataset.groupPaletteAsset=row.assetId
        card.style.cssText='border:1px solid var(--line);border-radius:6px;padding:8px;margin:6px 0;overflow-wrap:anywhere'
        const title=el('strong');title.textContent=row.name+' · '+row.width+'×'+row.height
        card.append(title,el('p',t('{before} → {after} colors · {changed} / {visible} changed/visible pixels',{before:row.sourceColors,after:row.outputColors,changed:row.changedPixels,visible:row.visiblePixels})),el('p',distanceText(row)),
          el('p',t('{protected} protected visible pixels · {pins} explicit pin colors',{protected:row.protectedVisiblePixels,pins:row.pinnedColors.length})))
        if(row.compositePreview)card.append(el('small','Visible composite only; original layers stay intact.'))
        groupRows.append(card);rowCards.set(row.assetId,card)
      }
      if(r.groupCopyPlan){
        // Get the exact ordinary active-asset preview of each member. No
        // response contains every image, and no commit can happen without
        // seeing all native results from the same pinned plan.
        const plan=r.groupCopyPlan,allIds=plan.targets.map(a=>a.assetId)
        if(plan.expectedVersion!==version||allIds.length!==r.groupReview.assets.length)
          throw Error(t('Group copy review changed; preview again.'))
        for(const row of r.groupReview.assets){
          if(!dialog.open)return;verify()
          if(getVersion()!==version)throw Error(t('Project changed; preview the palette again.'))
          if(row.assetId===asset.id)continue
          const reply=await api('pixel_refinement.palette_preview',{...args,assetId:row.assetId,
            companionAssetIds:allIds.filter(id=>id!==row.assetId)})
          if(!dialog.open)return;verify()
          const other=reply.result
          if(reply.version!==version||getVersion()!==version||
            other.groupCopyPlan?.fingerprint!==plan.fingerprint)
            throw Error(t('Group copy review changed; preview again.'))
          const pair=el('div');pair.className='refinement-pictures'
          const imgs=[el('img'),el('img')]
          imgs[0].alt=t('Original palette frame');imgs[1].alt=t('Reduced palette frame')
          imgs[0].src='data:image/png;base64,'+other.before;imgs[1].src='data:image/png;base64,'+other.data
          for(const im of imgs){im.style.width=row.width+'px';im.style.height=row.height+'px'}
          pair.append(figure(imgs[0],'Original palette frame'),figure(imgs[1],'Reduced palette frame'))
          await Promise.all(imgs.map(im=>im.decode()))
          if(!dialog.open)return;rowCards.get(row.assetId).append(pair)
        }
        await after.decode()
        if(!dialog.open)return;verify()
        if(getVersion()!==version)throw Error(t('Group copy review changed; preview again.'))
        groupCommit={expectedVersion:version,steps:groupPaletteCopySteps(plan)}
        groupApply.hidden=false;groupApply.disabled=false
      }
    }else summary.textContent=t('{before} → {after} shared colors · {changed} changed pixels · {frames} frames ({unique} unique)',{before:m.sourceColors,after:m.outputColors,changed:m.changedPixels,frames:m.frameCount,unique:m.uniqueFrames})
    details.textContent=distanceText(m)
    if(m.protectedColors?.length)details.textContent+=' · '+t('{count} protected colors retained.',{count:m.protectedColors.length})
    for(const c of r.palette){const chip=el('span');chip.textContent=c;chip.style.setProperty('--swatch',c);chip.dataset.pinned=String(pinnedColors.includes(c)||m.protectedColors?.includes(c));swatches.append(chip)}
    if(r.mapping?.length){
      const text=el('p','Most frequent changed colors (up to 16)');mapping.append(text)
      for(const row of r.mapping){const line=el('div'),from=el('span'),to=el('span');from.textContent=row.from;to.textContent=row.to;from.style.setProperty('--swatch',row.from);to.style.setProperty('--swatch',row.to);line.append(from,el('span','→'),to,el('span',t('{count} pixels',{count:row.pixels})));mapping.append(line)}
    }
    review=!groupMode&&m.changedPixels>0?{...args,expectedVersion:version,fingerprint:r.fingerprint}:null;apply.disabled=!review||!name.value.trim()
    status.textContent=t(groupMode?(groupCommit?'All native previews are ready. Save separate copies only if the shared palette suits every sprite.':'Group palette reviewed without saving. This group has no supported flat-raster copy plan.'):review?'Review the native pixels before saving. The original and project palette stay unchanged.':'The source already fits this palette. No new copy is needed.')
  }))
  const apply=button('Save reduced palette copy',()=>void run(async()=>{if(!review||companions().length)return;if(!name.reportValidity())return
    if(getVersion()!==review.expectedVersion)throw Error(t('Project changed; preview the palette again.'))
    await change('pixel_refinement.palette_create_copy',{...review,name:name.value.trim()},true);if(dialog.open)dialog.close()
  }))
  apply.className='primary';apply.disabled=true
  const groupApply=button('Save shared palette copies',()=>void run(async()=>{
    if(!groupCommit||!companions().length)return
    if(getVersion()!==groupCommit.expectedVersion)throw Error(t('Project changed; preview the palette again.'))
    await change('workflow.batch',groupCommit,false,t('Separate shared-palette copies saved. One Undo restores the whole group.'))
    if(dialog.open)dialog.close()
  }))
  groupApply.className='primary';groupApply.disabled=true;groupApply.hidden=true
  function resize(){for(const img of [before,after]){img.style.width=(asset.width*Number(zoom.value))+'px';img.style.height=(asset.height*Number(zoom.value))+'px'}}
  zoom.onchange=resize
  for(const n of [limit,pins,bake])n.addEventListener('input',invalidate)
  frame.onchange=()=>{clearResult();status.textContent=t('Choose preview to inspect this frame.')}
  name.oninput=()=>{apply.disabled=!review||!name.value.trim()}
  before.onclick=e=>{
    if(busy||!sampleReady)return
    const box=before.getBoundingClientRect(),x=Math.floor((e.clientX-box.left)*sample.width/box.width),y=Math.floor((e.clientY-box.top)*sample.height/box.height)
    if(x<0||y<0||x>=sample.width||y>=sample.height)return
    const rgba=sample.getContext('2d',{willReadFrequently:true}).getImageData(x,y,1,1).data
    if(rgba[3]!==255){status.textContent=t('Choose a fully opaque source pixel, or type its exact color.');return}
    const c='#'+Array.from(rgba.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')
    if(style.locked&&!style.palette.some(p=>p.toLowerCase()===c)){status.textContent=t('That color is outside the locked project palette.');return}
    const current=colors()
    if(current.includes(c))return
    pins.value=[...current,c].join(', ');invalidate()
  }
  const bakeField=el('label');bakeField.className='toggle';bakeField.append(bake,document.createTextNode(t('Allow raster copy: bake layers and rigs into one editable pixel layer.')));bake.setAttribute('aria-label',t('Allow raster copy'))
  const actions=el('div');actions.className='modular-part-actions';actions.append(createPreview,apply,groupApply)
  const controls=el('div'),frameField=field('Palette preview frame',frame),nameField=field('Asset name',name)
  controls.className='modular-fields';controls.append(field('Maximum shared colors',limit),frameField,field('Pixel comparison zoom',zoom),nameField)
  const lock=el('p',style.locked?'Project palette is locked. Result colors are restricted to the project palette.':'Project palette is unlocked. Result colors adapt to this asset.');lock.className='muted'
  const pinHint=el('p','Pin exact hex colors or click a fully opaque source pixel after preview. Pins must occur in the source.')
  const syncGroup=()=>{
    const selected=companions(),active=selected.length>0
    for(const choice of companionChoices)choice.disabled=selected.length>=7&&!choice.checked
    groupScope.hidden=!active
    for(const n of [nameField,frameField,bakeField,apply])n.hidden=active
    name.disabled=active;frame.disabled=active;bake.disabled=active
    pinHint.textContent=t(active?'Pin exact hex colors from any selected sprite, or sample an opaque pixel in the active preview. All occurrences of those colors remain unchanged.':'Pin exact hex colors or click a fully opaque source pixel after preview. Pins must occur in the source.')
    if(!style.locked)lock.textContent=t(active?'Project palette is unlocked. Result colors adapt to the selected sprites.':'Project palette is unlocked. Result colors adapt to this asset.')
    invalidate()
  }
  for(const choice of companionChoices)choice.addEventListener('change',syncGroup)
  body.append(el('p',t('Source: {name}',{name:asset.name})),lock,group,groupScope,controls,field('Pinned source colors',pins),pinHint,bakeField,actions,status,pictures,summary,details,swatches,mapping,groupRows)
  const header=el('div');header.className='modular-header';header.append(el('h2','Adaptive shared palette'),button('Close',()=>dialog.close()))
  dialog.append(header,el('p','Reduce colors across all frames together. Transparency and dimensions are unchanged. No dithering, geometry changes or redraw. Each result is a separate editable raster copy.'),body)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal()
}
