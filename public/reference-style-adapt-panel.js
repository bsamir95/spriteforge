import {t as translate,errorText} from './i18n.js'
import {supportsDetailContrast} from './detail-contrast-panel.js'

export const supportsReferenceStyleAdapt=(asset)=>!!asset&&!asset.buildingConstruction&&!asset.terrainPath&&!asset.modularComponent&&!asset.atlasId&&
 (asset.layers??[]).some(l=>supportsDetailContrast(asset,l)&&l.visible!==false&&l.opacity===1&&l.blend==='normal'&&!l.hasNativeContour)
export function openReferenceStyleAdapt({asset,style,api,change,sameTarget,getVersion,openRamps,t=translate}){
 if(!supportsReferenceStyleAdapt(asset))return
 const el=(tag,key,params)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,params);return n}
 const modal=el('dialog'),work=el('section'),list=el('div'),status=el('p'),images=el('div'),metrics=el('div')
 modal.className='modular-dialog reference-style-adapt-dialog';modal.setAttribute('aria-label',t('Adapt full material tones'))
 modal.style.cssText='width:min(820px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
 work.className='modular-work';status.setAttribute('role','status');images.className='refinement-pictures'
 images.style.cssText='display:flex;flex-wrap:wrap;gap:12px;min-width:0'
 const eligible=(asset.layers??[]).filter(l=>supportsDetailContrast(asset,l)&&l.visible!==false&&l.opacity===1&&l.blend==='normal'&&!l.hasNativeContour)
 const allowed=new Set((style.palette??[]).map(c=>String(c).toLowerCase()))
 const hex=/^#[a-f0-9]{6}$/i
 // OKLab L only for draft ordering, matching core/adaptive-palette.js.
 const labL=c=>{const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},[r,g,b]=[1,3,5].map(i=>linear(Number.parseInt(c.slice(i,i+2),16)))
  const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b)
  return .2104542553*l+.793617785*m-.0040720468*s
 }
 const orderTones=colors=>colors.every(c=>hex.test(c))?[...colors].sort((a,b)=>labL(a)-labL(b)||a.localeCompare(b)):colors
 // Server validates actual perceptual lightness order; do not duplicate the
 // mapping algorithm in UI. Show only exactly four valid allowed swatches.
 const ramps=Object.entries(style.materials??{}).filter(([,v])=>Array.isArray(v)&&v.length===4&&v.every(c=>hex.test(c)&&(!style.locked||allowed.has(c.toLowerCase()))))
 let parts=[],review=null,busy=false,initialVersion=null,ready=false,namedMasks=[]
 const maxParts=()=>Math.min(6,eligible.length+Math.max(0,namedMasks.length-1))
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.onclick=fn;return n}
 const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0;max-width:100%';n.setAttribute('aria-label',t(key));l.append(n);return l}
 const select=(items,value,fn)=>{
  const n=el('select');n.style.cssText='width:100%;max-width:100%;min-width:0;min-height:44px'
  for(const [v,title] of items)n.append(new Option(title,v))
  n.value=value;n.onchange=()=>fn(n.value);return n
 }
 const currentVersion=async()=>typeof getVersion==='function'?getVersion():(await api('asset.inspect',{assetId:asset.id})).version
 async function verify(){
  if(!modal.open||!sameTarget()||await currentVersion()!==initialVersion)throw Error(t('Source changed; reopen full material adaptation.'))
 }
 function sync(){
  add.disabled=busy||parts.length>=maxParts()
  compare.disabled=busy||!ready||!ramps.length||parts.some(p=>!p.layerId||!p.projectMaterial)
  save.disabled=busy||!review||!accepted.checked
  for(const [i,p] of parts.entries()){
   if(!contactEligible(p))p.preserveContacts=false
   const control=list.querySelector('[data-contact-part="'+i+'"]')
   if(control){control.disabled=busy||!contactEligible(p);control.checked=!!p.preserveContacts}
  }
 }
 function invalidate(){review=null;accepted.checked=false;confirmation.hidden=true;images.replaceChildren();metrics.replaceChildren();status.textContent='';sync()}
 async function run(fn){
  if(busy)return
  busy=true;work.inert=true;modal.setAttribute('aria-busy','true');sync()
  try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}
  finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy');sync()}
 }
 const newPart=()=>({layerId:'',materialMaskId:'',projectMaterial:'',mode:'auto',swatches:[],uniqueColors:0,pinned:'',outline:'',useDetail:false,detailPalette:'',contrastPalette:'',preserveContacts:false})
 const colorList=value=>value.split(/[\s,;]+/).map(s=>s.trim().toLowerCase()).filter(Boolean)
 function contactEligible(part){
  const shades=colorList(part.detailPalette),anchors=(ramps.find(([k])=>k===part.projectMaterial)?.[1]??[]).map(c=>c.toLowerCase())
  return parts.length===1&&!!part.layerId&&!!part.projectMaterial&&part.mode!=='restore-ordered-contrast'&&part.useDetail&&
   shades.length>=5&&shades.length<=12&&shades.every(c=>hex.test(c)&&allowed.has(c))&&new Set(shades).size===shades.length&&
   anchors.length===4&&anchors.every(c=>shades.includes(c))
 }

 function updateColor(part,key,c,checked){
  const values=new Set(colorList(part[key]));if(checked)values.add(c);else values.delete(c)
  part[key]=[...values].join(', ');invalidate();draw()
 }
 function chip(c){const n=el('span');n.textContent=c;n.style.cssText='background:'+c+';padding:4px 6px;color:white;text-shadow:0 1px 2px black;border:1px solid #716d76';return n}
 function refreshSwatches(part){
  part.swatches=[];part.pinned='';part.outline='';part.uniqueColors=0;invalidate();draw()
  if(!part.layerId)return
  const layerId=part.layerId,materialMaskId=part.materialMaskId
  void run(async()=>{
   await verify()
   const {result,version}=await api('reference_style.swatches',{assetId:asset.id,layerId,...(materialMaskId?{materialMaskId}:{}),expectedVersion:initialVersion})
   await verify();if(version!==initialVersion||part.layerId!==layerId||part.materialMaskId!==materialMaskId)return
   part.swatches=(result.swatches??[]).filter(s=>hex.test(s.color));part.uniqueColors=result.uniqueColors??part.swatches.length;draw()
  })
 }
 function draw(){
  list.replaceChildren()
  parts.forEach((part,index)=>{
   const row=el('section');row.style.cssText='border:1px solid #57525f;padding:8px;margin:8px 0;border-radius:6px;min-width:0;overflow-wrap:anywhere'
   row.append(el('strong','Part {number}',{number:index+1}))
   const layerSelect=select([['',t('Choose a layer')],...eligible.map(l=>[l.id,l.name])],part.layerId,id=>{
    part.layerId=id;part.materialMaskId='';refreshSwatches(part)
   })
   const role=select([['',t('Choose a project material')],...ramps.map(([k,v])=>[k,t(k[0].toUpperCase()+k.slice(1))+' · '+v.join(' ')])],part.projectMaterial,v=>{part.projectMaterial=v;part.useDetail=false;part.detailPalette='';part.contrastPalette='';invalidate();draw()})
   const mode=select([['auto',t('Automatic tone range')],['absolute-lightness',t('Preserve absolute lightness')],['relative-lightness',t('Use full material contrast')],['restore-ordered-contrast',t('Restore compressed ordered tones')]],part.mode,v=>{part.mode=v;invalidate();draw()})
   row.append(field('Layer',layerSelect))
   if(namedMasks.length){
    const scope=select([['',t('Whole isolated layer')],...namedMasks.map(m=>[m.id,m.name+' · '+t('{count} pixels',{count:m.pixels})])],part.materialMaskId,v=>{part.materialMaskId=v;refreshSwatches(part)})
    scope.disabled=!part.layerId
    row.append(field('Material mask scope',scope))
   }
   row.append(field('Profile material',role),field('Tone mapping mode',mode))
   if(part.projectMaterial){const ramp=el('div');ramp.style.cssText='display:flex;flex-wrap:wrap;gap:4px;margin:8px 0';for(const c of ramps.find(([k])=>k===part.projectMaterial)?.[1]??[])ramp.append(chip(c));row.append(ramp)}
   if(part.projectMaterial){
    const restore=part.mode==='restore-ordered-contrast',anchors=(ramps.find(([k])=>k===part.projectMaterial)?.[1]??[]).map(c=>c.toLowerCase())
    if(!restore&&allowed.size>4){
     const useDetail=el('input');useDetail.type='checkbox';useDetail.checked=part.useDetail
     useDetail.onchange=()=>{part.useDetail=useDetail.checked;if(part.useDetail&&!part.detailPalette)part.detailPalette=anchors.join(', ');invalidate();draw()}
     const detailField=field('Use extra material shades',useDetail);detailField.style.cssText='display:flex;flex-direction:row;justify-content:flex-start;align-items:center;gap:8px;min-height:44px;max-width:100%';useDetail.style.cssText='width:20px;height:20px;flex:0 0 20px';detailField.prepend(useDetail);row.append(detailField)
    }
    if(restore||part.useDetail&&allowed.size>4){
     const key=restore?'contrastPalette':'detailPalette'
     row.append(el('p',restore?'Choose 3–12 approved project colors, one for each remaining eligible source tone, in dark-to-light order. This expands existing compressed tones, not missing geometry or erased details. Flat or noisy sources may be refused.':'Choose 5–12 project palette colors, including all four material anchors, in dark-to-light order. The project palette and material ramp stay unchanged.'))
     const order=el('textarea');order.rows=2;order.value=part[key];order.style.cssText='width:100%;box-sizing:border-box;min-height:44px';order.oninput=()=>{part[key]=order.value;invalidate()}
     const picker=select([['',t('Choose a project palette color')],...[...allowed].filter(c=>hex.test(c)).map(c=>[c,c])],'',()=>{})
     const append=button('Add chosen shade',()=>{const c=picker.value;if(c&&!colorList(part[key]).includes(c)){part[key]=orderTones([...colorList(part[key]),c]).join(', ');order.value=part[key];invalidate()}})
     const sort=button('Sort selected tones dark to light',()=>{part[key]=orderTones(colorList(part[key])).join(', ');order.value=part[key];invalidate()})
     row.append(field('Choose a project palette color',picker),append,field(restore?'Ordered contrast palette HEX colors':'Ordered detail palette HEX colors',order),sort)
    }
   }
   const contacts=el('input');contacts.type='checkbox';contacts.dataset.contactPart=String(index);contacts.checked=!!part.preserveContacts;contacts.disabled=!contactEligible(part)
   contacts.onchange=()=>{part.preserveContacts=contacts.checked&&contactEligible(part);invalidate()}
   const contactField=field('Preserve strong fixed material contacts',contacts)
   contactField.style.cssText='display:flex;flex-direction:row;justify-content:flex-start;align-items:center;gap:8px;min-height:44px;max-width:100%'
   contacts.style.cssText='width:20px;height:20px;flex:0 0 20px';contactField.prepend(contacts)
   row.append(contactField,el('p','Optional: one isolated material with an explicit 5–12 color detail palette. Protect strong neighboring lightness boundaries against unchanged opaque pixels. An unsafe palette is refused; no shape or relighting is inferred.'))
   const details=el('details');details.open=!!(part.pinned||part.outline);details.append(el('summary','Preserve source and outline colors'))
   details.append(el('p','Choose exact colors to preserve. These are explicit swatches, not inferred outlines.'))
   if(part.layerId)details.append(el('p','{count} editable source colors; first 24 shown.',{count:part.uniqueColors}))
   const grid=el('div');grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr));gap:5px'
   for(const s of part.swatches){
    const c=s.color.toLowerCase(),item=el('div');item.style.cssText='display:flex;flex-wrap:wrap;gap:6px;align-items:center'
    item.append(chip(c))
    for(const [key,title] of [['pinned','Pin'],['outline','Outline']]){
     const cb=el('input');cb.type='checkbox';cb.checked=colorList(part[key]).includes(c);cb.disabled=colorList(part[key==='pinned'?'outline':'pinned']).includes(c)
     cb.dataset.swatchColor=c;cb.dataset.swatchKey=key;cb.onchange=()=>updateColor(part,key,c,cb.checked)
     const l=el('label',title);l.style.cssText='display:flex;align-items:center;gap:3px;min-height:36px';cb.setAttribute('aria-label',t(title)+' '+c);l.prepend(cb);item.append(l)
    }
    grid.append(item)
   }
   details.append(grid)
   for(const [key,title] of [['pinned','Pinned source hex colors'],['outline','Preserved outline hex colors']]){
    const input=el('textarea');input.rows=2;input.value=part[key];input.placeholder='#29242b, #ffffff';input.style.cssText='width:100%;box-sizing:border-box;min-height:44px'
    input.oninput=()=>{
     part[key]=input.value;invalidate()
     for(const cb of details.querySelectorAll('[data-swatch-color]')){
      const k=cb.dataset.swatchKey,c=cb.dataset.swatchColor
      cb.checked=colorList(part[k]).includes(c)
      cb.disabled=colorList(part[k==='pinned'?'outline':'pinned']).includes(c)
     }
    }
    details.append(field(title,input))
   }
   row.append(details)
   const remove=button('Remove part',()=>{parts.splice(index,1);invalidate();draw()});remove.disabled=parts.length<=1;row.append(remove);list.append(row)
  })
  sync()
 }
 const add=button('Add another part',()=>{if(parts.length>=maxParts())return;parts.push(newPart());invalidate();draw()})
 const zoom=select([[1,'1×'],[2,'2×'],[4,'4×']].map(([v,title])=>[String(v),title]),'1',()=>resize())
 const showMask=el('input');showMask.type='checkbox';showMask.checked=false;showMask.onchange=()=>{const node=images.querySelector('[data-mask]');if(node)node.hidden=!showMask.checked}
 const name=el('input');name.type='text';name.maxLength=96;name.value=(asset.name??'').slice(0,70)+' · '+t('Adapted style')
 name.style.cssText='width:100%;box-sizing:border-box;min-height:44px'
 const accepted=el('input');accepted.type='checkbox';accepted.onchange=sync
 const confirmation=el('div');confirmation.hidden=true;confirmation.append(field('Editable copy name',name),field('I reviewed the color changes and warnings',accepted))
 function resize(){for(const im of images.querySelectorAll('img')){im.style.width=asset.width*Number(zoom.value)+'px';im.style.height=asset.height*Number(zoom.value)+'px'}}
 function picture(payload,key,mask=false){
  const f=el('figure');f.style.cssText='margin:0;max-width:100%;min-width:0';if(mask){f.dataset.mask='true';f.hidden=!showMask.checked}
  const scroll=el('div');scroll.style.cssText='max-width:100%;overflow:auto;border:1px solid #716d76'
  const im=el('img');im.src='data:image/png;base64,'+payload;im.alt=t(key);im.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#455047'
  scroll.append(im);f.append(el('figcaption',key),scroll);images.append(f)
 }
 const compare=button('Preview full material adaptation',()=>void run(async()=>{
  await verify();invalidate()
  if(parts.some(p=>!p.layerId||!p.projectMaterial))throw Error(t('Choose a layer and project material for each part.'))
  const scopes=new Map()
  for(const p of parts){
   const prior=scopes.get(p.layerId)??[]
   if(prior.length&&(!p.materialMaskId||prior.some(q=>!q||q===p.materialMaskId)))throw Error(t(namedMasks.length?'Use disjoint named masks for several roles on one layer.':'Choose each layer only once.'))
   prior.push(p.materialMaskId);scopes.set(p.layerId,prior)
  }
  const input=parts.map(p=>{
   const pinnedColors=colorList(p.pinned),outlineColors=colorList(p.outline),all=[...pinnedColors,...outlineColors]
   if(all.some(c=>!hex.test(c))||new Set(all).size!==all.length||pinnedColors.length>32||outlineColors.length>16)throw Error(t('Use distinct #RRGGBB pinned and outline colors.'))
   const result={layerId:p.layerId,...(p.materialMaskId?{materialMaskId:p.materialMaskId}:{}),projectMaterial:p.projectMaterial,mode:p.mode,pinnedColors,outlineColors}
   if(p.mode==='restore-ordered-contrast'){
    const contrastPalette=colorList(p.contrastPalette)
    if(contrastPalette.length<3||contrastPalette.length>12||contrastPalette.some(c=>!hex.test(c)||!allowed.has(c))||new Set(contrastPalette).size!==contrastPalette.length)throw Error(t('Choose 3–12 distinct approved project palette colors.'))
    result.contrastPalette=contrastPalette
   }else if(p.useDetail){
    const detailPalette=colorList(p.detailPalette),anchors=(ramps.find(([k])=>k===p.projectMaterial)?.[1]??[]).map(c=>c.toLowerCase())
    if(detailPalette.length<5||detailPalette.length>12||detailPalette.some(c=>!hex.test(c)||!allowed.has(c))||new Set(detailPalette).size!==detailPalette.length||!anchors.every(c=>detailPalette.includes(c)))throw Error(t('Choose 5–12 distinct project palette colors including all four material anchors.'))
    result.detailPalette=detailPalette
    if(p.preserveContacts&&contactEligible(p))result.preserveContacts=true
   }
   return result
  })
  const args={assetId:asset.id,parts:input,expectedVersion:initialVersion}
  const {result:r,version}=await api('reference_style.adapt_preview',args)
  await verify();if(version!==initialVersion)throw Error(t('Source changed; reopen full material adaptation.'))
  picture(r.before,'Material before');picture(r.after,'Material after');if(r.changedMask)picture(r.changedMask,'Changed pixel mask',true);resize()
  const summary=el('p','Changed pixels: {count}',{count:r.changedPixels})
  metrics.append(summary,el('p','Collapsed neighboring contrasts: {count} ({percent}%)',{count:r.collapsedEdges?.count??0,percent:Math.round(100*(r.collapseFraction??0))}),
   el('p','Reversed neighboring lightness: {count}',{count:r.reversedEdges?.count??0}),
   el('p','Visible colors outside project palette: {count}',{count:r.outsideProjectPalettePixels??0}))
  const warnings={'high-adjacent-contrast-collapse':'Many neighboring colors merge. Review texture and outline readability.',
   'adjacent-lightness-reversal':'Some neighboring shading contrasts reverse. Review the result carefully.',
   'retained-colors-outside-locked-palette':'Existing colors outside the locked palette are retained; this is not a fully palette-conforming result.',
   'detail-palette-no-strong-edge-improvement':'Additional shades did not reduce collapsed strong edges. Review before saving.'}
  for(const w of r.warnings??[]){const p=el('p',warnings[w]??w);p.setAttribute('role','alert');p.style.cssText='border-left:3px solid #e9b96d;padding-left:7px';metrics.append(p)}
  for(const part of r.parts??[]){
   const p=el('section'),m=part.metrics??{};p.style.cssText='border:1px solid #57525f;padding:7px;margin:5px 0;overflow-wrap:anywhere'
   const partName=el('strong');partName.textContent=part.layerName+(part.materialMaskName?' · '+part.materialMaskName:'')
   p.append(partName,el('p','{source} source colors · {mapped} mapped colors · {changes} pixels changed',{source:part.sourceColors,mapped:part.mappedColors,changes:m.changedPixels}),
    el('p','Pinned: {pin} · protected: {protect} · partial alpha: {alpha} · overlapping: {overlap}',{pin:m.pinnedPixels,protect:m.protectedPixels,alpha:m.partialAlphaPixels,overlap:m.nonIsolatedPixels}),
    el('p','Lightness change P95: {value}',{value:m.lightnessP95Delta??0}))
   if(part.detailContrast){
    const {baseline:b,proposed:a}=part.detailContrast
    const shades=el('div');shades.style.cssText='display:flex;flex-wrap:wrap;gap:4px';for(const c of part.detailPalette??[])shades.append(chip(c))
    p.append(el('strong','Four tones versus detail palette'),shades,
     el('p','Collapsed strong edges: {before} → {after} (of {total})',{before:b.collapsedStrongEdges,after:a.collapsedStrongEdges,total:b.strongEdges}),
     el('p','All collapsed contrast edges: {before} → {after} (of {total})',{before:b.collapsedEdges,after:a.collapsedEdges,total:b.distinctEdges}),
     el('p','Reversed strong edges: {before} → {after}',{before:b.reversedStrongEdges,after:a.reversedStrongEdges}),
     el('p','These are measured neighboring contrasts, not a visual quality score.'))
   }
   if(part.contactContrast){
    const {baseline:b,proposed:a}=part.contactContrast
    p.append(el('strong','Fixed contact comparison'),
     el('p','Measured fixed contacts: {count} · strong: {strong} · skipped partial-alpha: {skipped}',{count:b.edges,strong:b.strongEdges,skipped:b.skippedPartialContacts}),
     el('p','Fixed contacts collapsed (strong): {before} → {after}',{before:b.collapsedStrongEdges,after:a.collapsedStrongEdges}),
     el('p','Fixed contacts reversed (strong): {before} → {after}',{before:b.reversedStrongEdges,after:a.reversedStrongEdges}),
     el('p','All fixed contact reversals: {before} → {after}',{before:b.reversedEdges,after:a.reversedEdges}),
     el('p','Comparison is against the unconstrained detail palette, not a visual quality score.'))
   }
   if(part.contrastRestoration){
    const r=part.contrastRestoration,shades=el('div');shades.style.cssText='display:flex;flex-wrap:wrap;gap:4px';for(const c of part.contrastPalette??[])shades.append(chip(c))
    p.append(el('strong','Restored ordered contrast'),shades,el('p','Lightness span: {before} → {after}',{before:r.sourceLightnessSpan,after:r.targetLightnessSpan}),el('p','Eligible tones: {before} → {after}; collapsed: {count}',{before:r.sourceToneCount,after:r.targetToneCount,count:r.collapsedEligibleTones}),el('p','Only existing color structure is expanded; lost geometry is not restored.'))
   }
   const detail=el('details');detail.append(el('summary','Reviewed tone mappings'))
   const tones=el('ul');for(const item of part.mappingSummary??[]){const l=el('li');l.append(chip(item.from),document.createTextNode(' → '),chip(item.to),document.createTextNode(' · '+t('{count} pixels',{count:item.pixels})));tones.append(l)}
   detail.append(tones);if(part.mappingOmitted)detail.append(el('p','{count} additional mappings omitted from the summary.',{count:part.mappingOmitted}));p.append(detail);metrics.append(p)
  }
  if(r.canApply){review={...args,fingerprint:r.fingerprint,approved:true};confirmation.hidden=false;status.textContent=t('Review the complete preview. Source artwork is unchanged.')}
  else status.textContent=t('No safe visible material pixels would change.')
  sync()
 }))
 const save=button('Save material-adapted editable copy',()=>void run(async()=>{
  if(!review||!accepted.checked)return
  await verify();if(!name.value.trim())throw Error(t('Enter an editable copy name.'))
  await change('reference_style.adapt_apply',{...review,name:name.value.trim()},true);modal.close()
 }));save.className='primary'
 const actions=el('div');actions.className='row';actions.style.cssText='flex-wrap:wrap;gap:6px';actions.append(add,compare)
 const header=el('div');header.className='modular-header';header.append(el('h2','Adapt full material tones'),button('Close',()=>modal.close()))
 work.append(list,actions,status,field('Pixel comparison zoom',zoom),field('Show changed pixel mask',showMask),images,metrics,confirmation,save)
 modal.append(header,el('p','Assign one to six isolated layers to project material ramps. Review all eligible tones and preserve selected colors. This changes material colors only, not shape, perspective, lighting geometry or pixel density.'))
 const maskNote=el('p','Named material masks let you assign separate roles on one layer. Overlapping masks are rejected.');maskNote.hidden=true;modal.append(maskNote)
 if(!ramps.length)modal.append(el('p','No valid project ramps for this palette. Open Project material ramps to review them.'),button('Project material ramps',()=>{modal.close();openRamps?.()}))
 else modal.append(work)
 modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
 parts=[newPart()];draw()
 void run(async()=>{
  if(!sameTarget())return;initialVersion=await currentVersion();if(!modal.open||!sameTarget())return
  if(asset.materialMaskCount){
   const {result,version}=await api('material_masks.list',{assetId:asset.id,expectedVersion:initialVersion})
   await verify();if(version!==initialVersion)throw Error(t('Source changed; reopen full material adaptation.'))
   namedMasks=result.masks??[];maskNote.hidden=!namedMasks.length;draw()
  }
  ready=true;sync()
 })
}
