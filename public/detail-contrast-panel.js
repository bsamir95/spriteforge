import { t as translate } from './i18n.js'
import { supportsMaterialFinish } from './material-finish-panel.js'

export const supportsDetailContrast=(a,l)=>supportsMaterialFinish(a,l)&&l.opacity===1&&l.blend==='normal'
export function openDetailContrast({asset,layer,style,currentInk,api,change,sameProject,t=translate}) {
  const el=(tag,label)=>{
    const node=document.createElement(tag)
    if(label!==undefined)node.textContent=t(label)
    return node
  }
  const modal=el('dialog')
  modal.setAttribute('aria-label',t('Detail contrast'))
  modal.style.cssText='width:min(590px,94vw);max-height:85vh;overflow:auto;padding:16px'
  const work=el('section'),fields=el('div'),actions=el('div'),pictures=el('div'),status=el('p')
  status.setAttribute('role','status')
  fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:8px'
  actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap;margin:12px 0'
  pictures.style.cssText='display:flex;flex-wrap:wrap;gap:20px'
  const label=(name,node)=>{
    node.setAttribute('aria-label',t(name))
    const row=el('label',name);row.className='control';row.append(node);return row
  }
  const hexField=(value)=>{
    const input=el('input')
    Object.assign(input,{type:'text',value,required:true,pattern:'#[a-fA-F0-9]{6}',maxLength:7})
    return input
  }
  const from=hexField(currentInk)
  const to=style.locked?el('select'):hexField('#698497')
  if(style.locked)for(const c of style.palette)to.append(new Option(c,c))
  if(style.locked&&style.palette.includes('#698497'))to.value='#698497'
  const threshold=el('input')
  Object.assign(threshold,{type:'number',min:4,max:96,required:true,value:24})
  let approved,busy=false
  const button=(text,fn)=>{
    const node=el('button',text);node.type='button';node.addEventListener('click',fn);return node
  }
  const clear=()=>{
    approved=null;apply.disabled=true;status.textContent='';pictures.replaceChildren()
  }
  const run=async fn=>{
    if(busy||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const preview=button('Compare detail',()=>run(async()=>{
    clear()
    if(![from,to,threshold].every(field=>field.reportValidity()))return
    const args={assetId:asset.id,layerId:layer.id,from:from.value,to:to.value,threshold:threshold.valueAsNumber}
    const {result,version}=await api('detail_contrast.preview',args)
    if(!modal.open||!sameProject())return
    for(const [data,title] of [[result.detailBefore,'Before detail edit'],[result.detailAfter,'After detail edit']]){
      const fig=el('figure');fig.style.margin='0'
      const one=el('img'),zoom=el('img')
      for(const image of [one,zoom]){
        image.src='data:image/png;base64,'+data
        image.style.cssText='display:block;image-rendering:pixelated;background:#4a464c'
      }
      one.alt=t(title)+' · 1×';one.width=result.crop.w
      zoom.alt=t(title)+' · '+t('Enlarged view')
      zoom.width=Math.max(result.crop.w,Math.min(4*result.crop.w,210))
      zoom.style.margin='6px 0'
      fig.append(el('figcaption',title),one,zoom)
      pictures.append(fig)
    }
    const m=result.metrics
    status.textContent=t('Low-contrast edges: {before} → {after}. Weaker edges: {worse}.',{before:m.weakBefore,after:m.weakAfter,worse:m.worsened})
    if(!m.edges)status.textContent=t('No opaque detail boundary to measure.')
    if(m.protectedPixels)status.textContent+=' '+t('Protected pixels skipped: {count}.',{count:m.protectedPixels})
    if(!m.visiblePixels)return
    approved={...args,expectedVersion:version,fingerprint:result.fingerprint}
    apply.disabled=false
  }))
  const apply=button('Save as editable copy',()=>run(async()=>{
    if(!approved)return
    try{await change('detail_contrast.apply',approved,true);modal.close()}
    catch(error){clear();throw error}
  }))
  apply.className='primary';apply.disabled=true
  fields.append(label('Current color',from),label('New color',to),label('Low contrast threshold',threshold))
  fields.addEventListener('input',clear)
  fields.addEventListener('change',clear)
  actions.append(preview,apply,button('Close',()=>modal.close()))
  work.append(fields,actions,pictures,status)
  modal.append(el('h2','Detail contrast'),
    el('p','Check one swatch inside the selection at actual size. The contrast count is a guide, not a quality score. Save only if the detail reads better.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  modal.showModal()
}
