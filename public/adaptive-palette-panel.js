import { t as translate,errorText } from './i18n.js'

export function supportsAdaptivePalette(asset){
  return Boolean(asset&&asset.frames?.length&&asset.width<=256&&asset.height<=256&&asset.width*asset.height*asset.frames.length<=4_194_304&&asset.width*asset.height*asset.frames.length*Math.max(1,asset.layers.length)<=64_000_000&&
    !asset.grid&&!asset.atlasId&&!asset.tileset&&!asset.sceneStage&&!asset.styleFamily&&!asset.directionSet&&!asset.direction&&!asset.terrainPath&&!asset.buildingConstruction&&!asset.modularComponent)
}
export function openAdaptivePalette({asset,style,api,change,getVersion,sameTarget,t=translate}){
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
  const pictures=el('div');pictures.className='refinement-pictures';pictures.hidden=true
  const before=el('img'),after=el('img')
  before.alt=t('Original palette frame');after.alt=t('Reduced palette frame')
  function figure(image,key){const f=el('figure'),scroll=el('div');scroll.className='refinement-image-scroll';scroll.append(image);f.append(el('figcaption',key),scroll);return f}
  const bFig=figure(before,'Original palette frame'),aFig=figure(after,'Reduced palette frame')
  pictures.append(bFig,aFig)
  const sample=el('canvas');sample.width=asset.width;sample.height=asset.height
  const colors=()=>pins.value.trim()?pins.value.trim().split(/[\s,;]+/).filter(Boolean).map(c=>c.toLowerCase()):[]
  let review=null,busy=false,sampleReady=false
  const verify=()=>{if(!sameTarget())throw Error(t('Project or asset changed; reopen palette refinement.'))}
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.onclick=fn;return n}
  const clearResult=({keepSource=false}={})=>{
    review=null;apply.disabled=true;aFig.hidden=true;after.removeAttribute('src');summary.textContent='';details.textContent='';mapping.replaceChildren();swatches.replaceChildren()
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
    const args={assetId:asset.id,maxColors:Number(limit.value),pinnedColors,previewFrame:Number(frame.value),acknowledgeRasterBake:bake.checked,expectedVersion:getVersion()}
    const {result:r,version}=await api('pixel_refinement.palette_preview',args)
    if(!dialog.open)return;verify()
    if(version!==getVersion())throw Error(t('Project changed; preview the palette again.'))
    before.src='data:image/png;base64,'+r.before;after.src='data:image/png;base64,'+r.data
    pictures.hidden=false;aFig.hidden=false;resize()
    await before.decode();if(!dialog.open)return
    const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.clearRect(0,0,sample.width,sample.height);ctx.drawImage(before,0,0,sample.width,sample.height);sampleReady=true
    const m=r.metrics
    summary.textContent=t('{before} → {after} shared colors · {changed} changed pixels · {frames} frames ({unique} unique)',{before:m.sourceColors,after:m.outputColors,changed:m.changedPixels,frames:m.frameCount,unique:m.uniqueFrames})
    details.textContent=t('OKLab × 100 distance · Mean: {mean} · P95: {p95} · Max: {max}',{mean:Number(m.meanDeltaE).toFixed(2),p95:Number(m.p95DeltaE).toFixed(2),max:Number(m.maxDeltaE).toFixed(2)})
    if(m.protectedColors?.length)details.textContent+=' · '+t('{count} protected colors retained.',{count:m.protectedColors.length})
    for(const c of r.palette){const chip=el('span');chip.textContent=c;chip.style.setProperty('--swatch',c);chip.dataset.pinned=String(pinnedColors.includes(c)||m.protectedColors?.includes(c));swatches.append(chip)}
    if(r.mapping?.length){
      const text=el('p','Most frequent changed colors (up to 16)');mapping.append(text)
      for(const row of r.mapping){const line=el('div'),from=el('span'),to=el('span');from.textContent=row.from;to.textContent=row.to;from.style.setProperty('--swatch',row.from);to.style.setProperty('--swatch',row.to);line.append(from,el('span','→'),to,el('span',t('{count} pixels',{count:row.pixels})));mapping.append(line)}
    }
    review=m.changedPixels>0?{...args,expectedVersion:version,fingerprint:r.fingerprint}:null;apply.disabled=!review||!name.value.trim()
    status.textContent=t(review?'Review the native pixels before saving. The original and project palette stay unchanged.':'The source already fits this palette. No new copy is needed.')
  }))
  const apply=button('Save reduced palette copy',()=>void run(async()=>{if(!review)return;if(!name.reportValidity())return
    if(getVersion()!==review.expectedVersion)throw Error(t('Project changed; preview the palette again.'))
    await change('pixel_refinement.palette_create_copy',{...review,name:name.value.trim()},true);if(dialog.open)dialog.close()
  }))
  apply.className='primary';apply.disabled=true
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
  const actions=el('div');actions.className='modular-part-actions';actions.append(createPreview,apply)
  const controls=el('div');controls.className='modular-fields';controls.append(field('Maximum shared colors',limit),field('Palette preview frame',frame),field('Pixel comparison zoom',zoom),field('Asset name',name))
  const lock=el('p',style.locked?'Project palette is locked. Result colors are restricted to the project palette.':'Project palette is unlocked. Result colors adapt to this asset.');lock.className='muted'
  body.append(el('p',t('Source: {name}',{name:asset.name})),lock,controls,field('Pinned source colors',pins),el('p','Pin exact hex colors or click a fully opaque source pixel after preview. Pins must occur in the source.'),bakeField,actions,status,pictures,summary,details,swatches,mapping)
  const header=el('div');header.className='modular-header';header.append(el('h2','Adaptive shared palette'),button('Close',()=>dialog.close()))
  dialog.append(header,el('p','Reduce colors across all frames together. Transparency and dimensions are unchanged. No dithering, geometry changes or redraw. Each result is a separate editable raster copy.'),body)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal()
}
