import {t as translate} from './i18n.js'
import {supportsComponentReshape} from './component-reshape-panel.js'

export const supportsReferenceComponent=(asset,layer)=>supportsComponentReshape(asset,layer)
export function openReferenceComponent({asset,layer,api,change,sameProject,t=translate}) {
  const el=(tag,key)=>{
    const node=document.createElement(tag)
    if(key!==undefined)node.textContent=t(key)
    return node
  }
  const modal=el('dialog'),work=el('div'),fields=el('div'),previews=el('div'),status=el('p')
  modal.setAttribute('aria-label',t('Separate component'))
  modal.style.cssText='width:min(660px,94vw);max-height:86vh;overflow:auto;padding:16px'
  previews.style.cssText='display:flex;flex-wrap:wrap;gap:14px;margin:12px 0'
  status.setAttribute('role','status')
  const name=el('input')
  Object.assign(name,{required:true,type:'text',maxLength:96,value:t('Separated part')})
  name.setAttribute('aria-label',t('New layer name'))
  const label=el('label','New layer name')
  label.className='control';label.append(name)
  const actions=el('div')
  actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap'
  let approved,busy=false
  const button=(key,fn)=>{const btn=el('button',key);btn.type='button';btn.addEventListener('click',fn);return btn}
  const reset=()=>{
    approved=null;apply.disabled=true;status.textContent='';previews.replaceChildren()
  }
  const run=async fn=>{
    if(busy||!modal.open||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const preview=button('Preview separation',()=>run(async()=>{
    reset()
    if(!name.reportValidity()||!name.value.trim())return
    const args={assetId:asset.id,layerId:layer.id,name:name.value.trim()}
    const {result,version}=await api('reference_component.preview',args)
    if(!modal.open||!sameProject())return
    for(const [key,caption] of [['before','Original at 1×'],['component','Selected part only'],['rest','Remaining image']]){
      const fig=el('figure'), im=el('img')
      fig.style.cssText='margin:0;max-width:100%'
      im.src='data:image/png;base64,'+result[key];im.alt=t(caption)
      im.style.cssText='display:block;max-width:100%;image-rendering:pixelated;background:#4a514d'
      im.width=key==='before'?asset.width:Math.max(asset.width,Math.min(asset.width*3,160))
      fig.append(el('figcaption',caption),im);previews.append(fig)
    }
    status.textContent=t('{selected} pixels to separate; {protected} protected pixels remain in place.',{
      selected:result.metrics.selectedPixels,protected:result.metrics.protectedPixels})
    if(!result.metrics.selectedPixels)return
    approved={...args,fingerprint:result.fingerprint,expectedVersion:version}
    apply.disabled=false
  }))
  const apply=button('Save separated editable copy',()=>run(async()=>{
    if(!approved)return
    try{await change('reference_component.apply',approved,true);modal.close()}
    catch(error){reset();throw error}
  }))
  apply.className='primary';apply.disabled=true;name.addEventListener('input',reset)
  actions.append(preview,apply,button('Close',()=>modal.close()))
  fields.append(label,actions)
  work.append(fields,status,previews)
  modal.append(el('h2','Separate component'),
    el('p','Move the selected visible pixels to a named layer in a copy. The combined image and the original are unchanged. Check the separated part before saving.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal()
}
