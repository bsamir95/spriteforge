import {t as translate} from './i18n.js'

// Session-only draft: masks refer to one specific asset/layer. Each captured
// mask carries the core's source fingerprint; edited art invalidates replay.
const drafts=new Map()
export function openManualMultipart({projectId,asset,layer,api,change,sameTarget,selectNext,t=translate}){
 const key=JSON.stringify([projectId,asset.id,layer.id]),items=drafts.get(key)??[]
 drafts.set(key,items)
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);return n}
 const modal=el('dialog'),work=el('section'),status=el('p'),list=el('div'),preview=el('img')
 modal.setAttribute('aria-label',t('Separate captured selections'))
 modal.style.cssText='width:min(650px,94vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
 status.setAttribute('role','status')
 const scroller=el('div');scroller.style.cssText='max-width:100%;max-height:360px;overflow:auto'
 preview.alt=t('Proposed separate layers');preview.style.cssText='display:none;image-rendering:pixelated;background:#45414c';scroller.append(preview)
 const input=el('input'),label=el('label','New layer name')
 input.required=true;input.maxLength=96;input.type='text';input.setAttribute('aria-label',t('New layer name'));label.className='control';label.append(input)
 const button=(label,fn)=>{let b=el('button',label);b.type='button';b.style.minHeight='44px';b.addEventListener('click',fn);return b}
 let review,busy=false
 function invalidate(){review=null;save.disabled=true;preview.style.display='none';preview.removeAttribute('src');details.replaceChildren();status.textContent=''}
 const run=async fn=>{
  if(busy||!modal.open||!sameTarget())return
  busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
  try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=t(e?.message??String(e))}}
  finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
 }
 const redraw=()=>{
  list.replaceChildren()
  for(const [i,p] of items.entries()){
   const row=el('div');row.className='row';row.style.cssText='gap:8px;flex-wrap:wrap;margin:6px 0'
   const im=el('img');im.src='data:image/png;base64,'+p.mask;im.alt=t('Captured selection mask');im.style.cssText='width:48px;height:auto;image-rendering:pixelated;background:#45414c'
   const n=el('span');n.textContent=p.name+' · '+t('{count} pixels',{count:p.pixels})
   // A corrected selection replaces only this captured draft after the
   // core validates it. Never discard a valid mask before a retry succeeds.
   const replace=button('Replace with current selection',()=>run(async()=>{
    invalidate()
    await captureMask(p.name,i)
   }))
   replace.disabled=!asset.hasSelection
   replace.setAttribute('aria-label',t('Replace captured part: {name}',{name:p.name}))
   row.append(im,n,replace,button('Remove part',()=>{items.splice(i,1);invalidate();redraw()}));list.append(row)
  }
  capture.disabled=!asset.hasSelection||items.length>=6;compare.disabled=items.length<2;clear.disabled=!items.length
 }
 async function captureMask(name,index=null){
  // A read-only inspection gets current version even after multiple lasso edits.
  const {version}=await api('asset.inspect',{assetId:asset.id})
  const {result}=await api('reference_component.capture_selection',{assetId:asset.id,layerId:layer.id,expectedVersion:version})
  if(!modal.open||!sameTarget())return
  if(items.some(p=>p.sourceFingerprint!==result.sourceFingerprint))throw Error(t('The source artwork changed. Clear captured parts and start again.'))
  const captured={name,mask:result.data,pixels:result.pixels,sourceFingerprint:result.sourceFingerprint}
  if(index===null){items.push(captured);input.value=''}else items[index]=captured
  redraw()
  status.textContent=index===null?t('{count} pixels captured. No artwork changed.',{count:result.pixels}):
    t('{name}: {count} captured pixels replaced. No artwork changed.',{name,count:result.pixels})
 }
 const capture=button('Capture current canvas selection',()=>run(async()=>{
  invalidate()
  if(!input.reportValidity()||!input.value.trim())return
  const name=input.value.trim()
  if(items.some(p=>p.name.normalize('NFC').toLowerCase()===name.normalize('NFC').toLowerCase()))throw Error(t('Part names must be unique'))
  await captureMask(name)
 }))
 const details=el('ol')
 const compare=button('Preview separated parts',()=>run(async()=>{
  invalidate()
  const {version}=await api('asset.inspect',{assetId:asset.id})
  const args={assetId:asset.id,layerId:layer.id,parts:items.map(({name,mask,sourceFingerprint})=>({name,mask,sourceFingerprint})),expectedVersion:version}
  const {result,version:reviewVersion}=await api('reference_component.multi_preview',args)
  if(!modal.open||!sameTarget())return
  preview.src='data:image/png;base64,'+result.data;preview.style.width=result.layout.width+'px';preview.style.display='block'
  details.append(el('li','Original at 1×'),el('li','Remaining source pixels: {count}'))
  details.lastChild.textContent=t('Remaining source pixels: {count}',{count:result.residualPixels})
  for(const p of result.parts){const n=el('li');n.textContent=p.name+' · '+t('{count} pixels',{count:p.pixels});details.append(n)}
  review={...args,fingerprint:result.fingerprint,expectedVersion:reviewVersion};save.disabled=false
  status.textContent=t('{count} parts ready. Unassigned pixels remain in the original layer of the copy.',{count:items.length})
 }))
 const save=button('Save multipart editable copy',()=>run(async()=>{
  if(!review)return
  await change('reference_component.multi_apply',review,true);drafts.delete(key);modal.close()
 }));save.className='primary';save.disabled=true
 const clear=button('Clear captured parts',()=>{items.splice(0);invalidate();redraw()})
 const next=button('Select next part on canvas',()=>{modal.close();selectNext()})
 const controls=el('div');controls.className='row';controls.style.flexWrap='wrap';controls.append(capture,next,clear,compare,save)
 work.append(label,controls,list,status,scroller,details)
 modal.append(el('h2','Separate captured selections'),
  el('p','Select a part on the canvas, capture its mask and give it a name. Repeat for 2–6 parts, then preview and save one copy. Captures stay in this browser session; changing source artwork requires a new draft.'),work,button('Close',()=>modal.close()))
 modal.addEventListener('close',()=>modal.remove(),{once:true})
 document.body.append(modal);modal.showModal();redraw()
}
