import {t as translate} from './i18n.js'
import {describeMaterial} from './material-regions-panel.js'
import {createPreviewCorrections} from './part-preview-corrections.js'
import {supportsDetailContrast} from './detail-contrast-panel.js'
import {openGuidedReference} from './reference-guided-panel.js'

export const supportsPartSuggestions=(asset,layer)=>supportsDetailContrast(asset,layer)&&!asset.approved
const reasons={
  background:'Pick a visible pixel on this layer.',
  'too-small':'This area is too small to suggest a part. Try the lasso.',
  'protected-boundary':'This part touches a protected area. Try the lasso without including that area.',
  'broad-region':'The area is too broad to suggest a part. Try the lasso.',
  'ambiguous-neighbor':'Nearby pixels make the boundary unclear. Try the lasso.',
  'outside-canvas':'Pick a pixel inside the canvas.',
  'excluded-reachable':'The part is still connected to the excluded pixel. Extend the boundary or use the lasso.',
  'invalid-boundary':'The boundary is not usable. Keep it away from both marked pixels, then try again.',
  'invalid-exclude':'Mark a different visible pixel on the neighboring part.',
  'empty-refinement':'The draft removes every selected pixel. Undo the last draft or add pixels before confirming.',
  'invalid-correction':'This correction could not be applied. Undo the latest draft and trace a simpler area.',
  'duplicate-component':'Two wanted marks found the same part. Remove a mark or choose a separate part.',
  'incompatible-boundary':'A traced boundary cannot be combined with several wanted marks. Use one wanted mark with the boundary, or remove the boundary.',
  'incompatible-refinement':'Use the 1 px brush, not polygon corrections, with multiple wanted marks.',
  'outside-selection':'Pick a pixel inside your current canvas selection.',
}

export function openPartSuggestions({asset,layer,sourceUrl,api,change,t=translate,sameTarget,refine,lasso}) {
  const el=(tag,content)=>{
    const node=document.createElement(tag)
    if(content!==undefined)node.textContent=t(content)
    return node
  }
  const modal=el('dialog'),work=el('section'),actions=el('div'),status=el('p')
  const title='Suggest a sprite part'
  modal.setAttribute('aria-label',t(title))
  modal.style.cssText='width:min(590px,94vw);max-height:85vh;overflow:auto;padding:16px'
  actions.className='row'
  actions.style.cssText='gap:8px;flex-wrap:wrap;margin:12px 0'
  status.setAttribute('role','status')
  const pictures=el('div')
  pictures.style.cssText='display:flex;flex-wrap:wrap;gap:10px'
  const image=(caption,alt)=>{
    const img=el('img'), figure=el('figure')
    figure.style.cssText='margin:0;min-width:0;max-width:100%'
    img.style.cssText='display:block;max-width:100%;height:auto;image-rendering:pixelated;background:#45414c'
    img.width=Math.max(asset.width,Math.min(asset.width*4,235))
    img.alt=t(alt)
    figure.append(el('figcaption',caption),img)
    return {img,figure}
  }
  const source=image('Current layer','Source sprite; click a pixel to set the seed')
  const overlay=image('Highlighted pixels','Suggested part overlay')
  source.img.src=sourceUrl
  source.img.style.cursor='crosshair'
  const guide=el('div');guide.style.cssText='position:relative;width:fit-content;max-width:100%'
  source.img.replaceWith(guide);guide.append(source.img)
  const svgNode=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const guides=svgNode('svg')
  guides.setAttribute('viewBox',`0 0 ${asset.width} ${asset.height}`)
  guides.setAttribute('aria-hidden','true')
  guides.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  guide.append(guides)
  pictures.append(source.figure,overlay.figure)
  const coordinates=el('div')
  coordinates.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,120px));gap:8px;margin:12px 0'
  const number=(label,max)=>{
    const node=el('input'),wrap=el('label',label)
    Object.assign(node,{type:'number',step:1,min:0,max,required:true})
    node.setAttribute('aria-label',t(label));wrap.className='control';wrap.append(node)
    coordinates.append(wrap);return node
  }
  const x=number('Seed X · px',asset.width-1),y=number('Seed Y · px',asset.height-1)
  const examples=el('input'),exampleLabel=el('label','Compare with reviewed examples')
  examples.type='checkbox';exampleLabel.className='toggle';exampleLabel.prepend(examples)
  const bound=el('input'),boundLabel=el('label','Limit to current canvas selection')
  bound.type='checkbox';bound.disabled=!asset.hasSelection
  boundLabel.className='toggle';boundLabel.hidden=!asset.hasSelection;boundLabel.prepend(bound)
  const silhouette=el('input'),silhouetteLabel=el('label','Follow connected shape inside selection')
  silhouette.type='checkbox';silhouette.setAttribute('aria-label',t('Follow connected shape inside selection'));silhouette.disabled=true
  silhouetteLabel.className='toggle';silhouetteLabel.hidden=!asset.hasSelection;silhouetteLabel.prepend(silhouette)
  const silhouetteHint=el('p','Uses visible connected pixels, never color similarity or material recognition. Review the shape boundary.');silhouetteHint.hidden=true
  function button(label,fn){
    const n=el('button',label);n.type='button';n.addEventListener('click',fn);return n
  }
  const guideLabel=el('label','Guidance mode'),mode=el('select'),guidance=el('p'),summary=el('p')
  mode.setAttribute('aria-label',t('Guidance mode'))
  guideLabel.className='control';guideLabel.append(mode)
  for(const [value,label] of [['target','Mark wanted pixel'],['additional','Add another wanted mark'],['exclude','Mark unwanted neighbor'],['boundary','Trace boundary']])
    mode.append(new Option(t(label),value))
  const guideInputs=el('div');guideInputs.className='row'
  guideInputs.style.cssText='flex-wrap:wrap;gap:8px;margin:8px 0'
  const tips={
    target:'Pick a pixel you want to keep.',
    additional:'Place one mark on each separate part, then preview. The tool follows pixels you mark; it does not recognize objects.',
    exclude:'Pick a pixel in the neighboring part you want to leave out.',
    boundary:'Click along the dividing line to add points. Extend it to the edge of the colored area or trace a closed loop. Then preview.',
  }
  const maxPoints=32
  let target,exclude,boundary=[],additional=[],reviewed,busy=false
  const coordinate=()=>x.validity.valid&&y.validity.valid?[x.valueAsNumber,y.valueAsNumber]:null
  const currentCoords=()=>mode.value==='target'?coordinate():target
  const eq=(a,b)=>a&&b&&a[0]===b[0]&&a[1]===b[1]
  const setCoords=point=>{ x.value=point?.[0]??'';y.value=point?.[1]??'' }
  function drawGuidance(){
    for(const option of mode.options){
      if(option.value==='boundary')option.disabled=!!additional.length
      if(option.value==='additional')option.disabled=!!boundary.length||silhouette.checked
    }
    guidance.textContent=t(tips[mode.value])
    syncSwatches()
    if(additional.length||boundary.length)guidance.append(' '+t(reasons['incompatible-boundary']))
    undoPoint.disabled=!boundary.length
    clearGuide.disabled=!exclude&&!boundary.length
    removeAnchor.hidden=clearAnchors.hidden=!additional.length
    examples.disabled=!!additional.length||silhouette.checked
    silhouette.disabled=!bound.checked||!!additional.length
    silhouetteHint.hidden=!silhouette.checked
    extraSummary.hidden=!additional.length
    extraSummary.textContent=t('Extra wanted marks: {points}',{points:additional.map(p=>p.join(', ')).join(' · ')})
    summary.textContent=t('Wanted: {target} · Unwanted: {exclude} · Boundary points: {count}',{
      target:currentCoords()?.join(', ')??'–',exclude:exclude?.join(', ')??'–',count:boundary.length,
    })
    const pos=([x,y])=>`${x+.5},${y+.5}`
    guides.replaceChildren()
    if(boundary.length>=2){
      const line=svgNode('polyline')
      line.setAttribute('points',boundary.map(pos).join(' '))
      for(const [k,v] of Object.entries({fill:'none',stroke:'#fbca64','stroke-width':1.8,'vector-effect':'non-scaling-stroke'}))line.setAttribute(k,v)
      guides.append(line)
    }
    function marker(point,kind,color){
      if(!point)return
      const [x,y]=point.map(v=>v+.5),dot=svgNode(kind)
      const shape=kind==='circle'?{cx:x,cy:y,r:.43}:kind==='rect'
        ?{x:x-.43,y:y-.43,width:.86,height:.86}
        :{points:`${x},${y-.43} ${x-.43},${y+.43} ${x+.43},${y+.43}`}
      for(const [k,v] of Object.entries({...shape,fill:color,stroke:'#252332','stroke-width':.6,
        'vector-effect':'non-scaling-stroke'}))dot.setAttribute(k,v)
      guides.append(dot)
    }
    marker(currentCoords(),'circle','#66f6d7')
    for(const point of additional)marker(point,'circle','#86bcff')
    marker(exclude,'rect','#ff708d')
    for(const point of boundary)marker(point,'polygon','#fbca64')
  }
  let previousMode='target'
  mode.addEventListener('change',()=>{
    if(previousMode==='target')target=coordinate()
    previousMode=mode.value
    setCoords(mode.value==='target'?target:mode.value==='exclude'?exclude:mode.value==='additional'?undefined:boundary.at(-1))
    drawGuidance()
  })
  function setPoint(point){
    clear()
    const selected=currentCoords()
    if(mode.value==='target'){
      if(eq(point,exclude)||additional.some(v=>eq(v,point))||boundary.some(v=>eq(v,point))){ status.textContent=t('The marked pixels and boundary points must be separate.');return false }
      setCoords(point);target=point
    } else if(mode.value==='additional'){
      if(!selected){status.textContent=t('Place the first wanted mark before adding another.');return false}
      if(additional.length>=5){status.textContent=t('Use at most five extra wanted marks.');return false}
      if(eq(point,selected)||eq(point,exclude)||[...boundary,...additional].some(v=>eq(v,point))){
        status.textContent=t('The marked pixels and boundary points must be separate.');return false
      }
      additional.push(point)
    } else if(mode.value==='exclude'){
      if(eq(point,selected)||additional.some(v=>eq(v,point))||boundary.some(v=>eq(v,point))){ status.textContent=t('The marked pixels and boundary points must be separate.');return false }
      exclude=point
    } else {
      if(eq(point,selected)||eq(point,exclude)||additional.some(v=>eq(v,point))){status.textContent=t('The marked pixels and boundary points must be separate.');return false}
      if(boundary.length>=maxPoints){status.textContent=t('Use at most 32 boundary points.');return false}
      if(!eq(boundary.at(-1),point))boundary.push(point)
    }
    drawGuidance()
    return true
  }
  const place=button('Place guidance point',()=>{
    if(!x.reportValidity()||!y.reportValidity())return
    setPoint(coordinate())
  })
  const undoPoint=button('Remove last boundary point',()=>{boundary.pop();clear();drawGuidance()})
  const clearGuide=button('Clear unwanted mark and boundary',()=>{
    exclude=undefined;boundary=[];clear();drawGuidance()
  })
  const extraSummary=el('p')
  extraSummary.setAttribute('aria-live','polite')
  const removeAnchor=button('Remove last wanted mark',()=>{additional.pop();clear();drawGuidance()})
  const clearAnchors=button('Clear extra wanted marks',()=>{additional=[];clear();drawGuidance()})
  guideInputs.append(place,undoPoint,clearGuide,removeAnchor,clearAnchors)
  const swatchBox=el('details'),swatchItems=el('div'),swatchStatus=el('p')
  const selectedColors=new Set()
  swatchItems.className='row'
  swatchItems.style.cssText='flex-wrap:wrap;gap:6px'
  swatchStatus.setAttribute('role','status')
  swatchBox.append(el('summary','Add exact colors in canvas selection'),
    el('p','Adds matching pixels only inside your manual selection. Protection still applies. Review before confirming.'),
    swatchItems,swatchStatus)
  function syncSwatches(){
    const active=Boolean(!silhouette.checked&&additional.length&&asset.hasSelection&&bound.checked)
    swatchBox.hidden=!active
    if(!active){swatchBox.open=false;selectedColors.clear();swatchItems.replaceChildren();swatchStatus.textContent=''}
  }
  const loadColors=async()=>{
    const {result}=await api('material_ramp.source_swatches',{assetId:asset.id,layerId:layer.id})
    if(!modal.open||!sameTarget())return
    swatchItems.replaceChildren()
    for(const {color,pixels} of result.swatches){
      if(!/^#[0-9a-f]{6}$/i.test(color))continue
      const swatch=button('',()=>{
        if(selectedColors.has(color))selectedColors.delete(color)
        else{
          if(selectedColors.size>=8)return
          selectedColors.add(color)
        }
        swatch.setAttribute('aria-pressed',String(selectedColors.has(color)))
        swatch.classList.toggle('primary',selectedColors.has(color))
        for(const item of swatchItems.children)item.disabled=selectedColors.size>=8&&item.getAttribute('aria-pressed')==='false'
        forgetReview()
        corrections.enable(false)
        overlay.figure.hidden=true
        swatchStatus.textContent=t('{count} of 8 colors selected. Preview before confirming.',{count:selectedColors.size})
      })
      swatch.setAttribute('aria-pressed',String(selectedColors.has(color)))
      swatch.classList.toggle('primary',selectedColors.has(color))
      swatch.disabled=selectedColors.size>=8&&!selectedColors.has(color)
      swatch.setAttribute('aria-label',t('Use color {color}, {pixels} available pixels',{color,pixels}))
      const sample=el('span')
      sample.style.cssText='display:inline-block;width:1em;height:1em;border:1px solid currentColor;background:'+color
      sample.setAttribute('aria-hidden','true')
      swatch.style.cssText='min-height:34px;margin:0'
      swatch.append(sample,' '+color+' · '+pixels)
      swatchItems.append(swatch)
    }
    swatchStatus.textContent=swatchItems.children.length?t('{count} of 8 colors selected. Preview before confirming.',{count:selectedColors.size}):
      t('No selectable colors in this area.')
    if(result.omittedColors)swatchStatus.append(' '+t('Only the 24 most common selectable colors are shown.'))
  }
  swatchBox.addEventListener('toggle',()=>{if(swatchBox.open&&!swatchBox.hidden)void run(loadColors)})
  function forgetReview(){
    reviewed=null;apply.disabled=true;refineButton.disabled=true;status.textContent=''
  }
  function clear(){
    forgetReview()
    overlay.figure.hidden=true;overlay.img.removeAttribute('src');corrections.clear()
  }
  async function run(fn){
    if(busy||!modal.open||!sameTarget())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try {await fn()}
    catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const scan=button('Preview suggested part',()=>run(async()=>{
    forgetReview()
    const wanted=currentCoords()
    if(!wanted){status.textContent=t(tips.target);return}
    if(additional.some(p=>eq(p,wanted))||eq(wanted,exclude)||boundary.some(p=>eq(p,wanted)||eq(p,exclude))){
      status.textContent=t('The marked pixels and boundary points must be separate.');return
    }
    if(additional.length&&boundary.length){
      status.textContent=t(reasons['incompatible-boundary']);return
    }
    if(boundary.length===1||boundary.length&&!exclude){
      status.textContent=t('Mark the unwanted neighbor and add at least two boundary points to preview a line.');return
    }
    const operations=corrections.operations
    const args={assetId:asset.id,layerId:layer.id,x:wanted[0],y:wanted[1],useExamples:!silhouette.checked&&!additional.length&&examples.checked,
      withinSelection:bound.checked,...(silhouette.checked?{connectivity:'silhouette'}:{}),...(selectedColors.size?{addColors:[...selectedColors]}:{}),...(additional.length?{additionalAnchors:[...additional]}:{}),...(exclude?{exclude}:{}),...(boundary.length?{boundary:[...boundary]}:{}),
      ...(operations.length?{[additional.length?'brushCorrections':'corrections']:operations}:{})}
    const {result,version}=await api('reference_part.preview',args)
    if(!modal.open||!sameTarget())return
    if(result.status!=='candidate'||!result.candidate){
      if(operations.length&&result.data){
        overlay.img.src='data:image/png;base64,'+result.data
        await overlay.img.decode()
        if(!modal.open||!sameTarget())return
        overlay.figure.hidden=false
      }else{
        corrections.enable(false);overlay.figure.hidden=true
      }
      status.textContent=t(reasons[result.reason]??'No reliable part found. Try the lasso or choose another layer.')
      if(result.failedAnchor)status.append(' '+t('Wanted mark {number} ({x}, {y}).',{...result.failedAnchor,number:result.failedAnchor.index+1}))
      return
    }
    overlay.img.src='data:image/png;base64,'+result.data
    await overlay.img.decode()
    if(!modal.open||!sameTarget())return
    overlay.figure.hidden=false
    corrections.enable()
    reviewed={...args,expectedVersion:version,fingerprint:result.fingerprint}
    status.textContent=t('{count} pixels suggested. Inspect the highlighted boundary before confirming.',{count:result.candidate.pixels})
    if(additional.length)status.append(' '+t('Refine the highlighted selection with the 1 px brush.'))
    else status.append(' '+describeMaterial(result.candidate,t))
    if(result.refinement)status.append(' '+t('Draft: {addedPixels} added · {removedPixels} removed · {blockedPixels} blocked.',result.refinement))
    if(additional.length&&result.refinement?.blockedPixels)status.append(' '+t('Blocked pixels were left unchanged. Check the current selection, protected regions and guidance marks.'))
    apply.disabled=false;refineButton.disabled=false
  }))
  const confirm=correct=>run(async()=>{
    if(!reviewed)return
    if(corrections.started){status.textContent=t('Finish or clear the unfinished correction before confirming.');return}
    try{
      await change('reference_part.select',reviewed)
      modal.close()
      if(correct&&sameTarget())refine()
    } catch(error){clear();throw error}
  })
  const apply=button('Use as canvas selection',()=>confirm(false))
  const refineButton=button('Use and refine selection',()=>confirm(true))
  const close=button('Close',()=>modal.close())
  const fallback=button('Switch to lasso',()=>{
    if(busy||!sameTarget())return
    modal.close()
    lasso()
  })
  const guided=button('Guided color selection',()=>{
    if(busy||!sameTarget())return
    modal.close()
    openGuidedReference({asset,layer,sourceUrl,api,change,t,sameTarget,refine,lasso})
  })
  apply.className='primary'
  source.img.addEventListener('click',e=>{
    const box=source.img.getBoundingClientRect()
    if(!box.width||!box.height)return
    const point=[
      Math.max(0,Math.min(asset.width-1,Math.floor((e.clientX-box.left)*asset.width/box.width))),
      Math.max(0,Math.min(asset.height-1,Math.floor((e.clientY-box.top)*asset.height/box.height))),
    ]
    if(mode.value!=='target')setCoords(point)
    if(setPoint(point)&&!['boundary','additional'].includes(mode.value))scan.click()
  })
  for(const input of [x,y]){
    input.addEventListener('input',()=>{clear();if(mode.value==='target')drawGuidance()})
    input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();place.click()}})
  }
  examples.addEventListener('input',()=>{clear();syncSwatches()})
  bound.addEventListener('input',()=>{if(!bound.checked)silhouette.checked=false;clear();drawGuidance()})
  silhouette.addEventListener('input',()=>{if(silhouette.checked){examples.checked=false;if(mode.value==='additional'){mode.value='target';previousMode='target';setCoords(target)}}clear();drawGuidance()})
  const corrections=createPreviewCorrections({asset,image:overlay.img,t,preview:()=>scan.click(),
    status:message=>status.textContent=message,isBrush:()=>additional.length>0,allowInput:()=>!busy&&modal.open&&sameTarget()})
  actions.append(scan,apply,refineButton)
  work.append(pictures,corrections.controls,guideLabel,guidance,coordinates,guideInputs,summary,extraSummary,exampleLabel,boundLabel,silhouetteLabel,silhouetteHint,swatchBox,actions)
  clear();drawGuidance()
  modal.append(el('h2',title),el('p',layer.name),
    el('p','Pick a pixel on the part, or enter its coordinates. Suggestions follow visible pixel boundaries, not object names.'),
    el('p','Touching parts of similar colors can be grouped. Check the boundary or switch to lasso.'),
    el('p','Confirming replaces the canvas selection only. Artwork and protection stay unchanged.'),
    work,status,guided,fallback,close)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal()
}
