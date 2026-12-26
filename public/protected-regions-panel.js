import { t as translate } from './i18n.js'

export function openProtectedRegions({asset,api,change,sameProject,sameTarget,selectOnCanvas,t=translate}) {
  const el=(tag,key)=>{
    const node=document.createElement(tag)
    if(key)node.textContent=t(key)
    return node
  }
  const caption=(key,field)=>{
    const row=el('label',key); row.className='control'
    field.setAttribute('aria-label',t(key)); row.append(field)
    return row
  }
  const modal=el('dialog'), work=el('div'), controls=el('div'), status=el('p')
  modal.setAttribute('aria-label',t('Protected areas'))
  modal.style.cssText='width:min(515px,94vw);max-height:85vh;overflow:auto;padding:16px'
  controls.className='row';controls.style.cssText='gap:8px;flex-wrap:wrap'
  status.setAttribute('role','status')
  const name=el('input'), regions=el('select'), preview=el('img'), summary=el('p'), nextArea=el('p')
  nextArea.hidden=true
  name.type='text';name.maxLength=48;name.autocomplete='off';name.placeholder=t('For example: Roof')
  preview.alt=t('Protected area preview')
  preview.style.cssText='display:block;max-width:100%;image-rendering:pixelated;background:#454b49'
  preview.hidden=true
  let busy=false, version
  const button=(key,fn)=>{
    const btn=el('button',key);btn.type='button';btn.addEventListener('click',fn)
    return btn
  }
  const updateButtons=()=>{
    save.disabled=!asset.hasSelection||!name.value.trim()
    // The global primary style has dark text; without its colored
    // background a disabled primary label disappears in dark mode.
    save.classList.toggle('primary',!save.disabled)
    save.classList.toggle('outline',save.disabled)
    remove.disabled=!regions.value
    name.disabled=!asset.hasSelection
  }
  const setPreview=async()=>{
    const {result}=await api('protected_regions.preview',{assetId:asset.id,...(regions.value?{regionId:regions.value}:{})})
    if(!modal.open||!sameProject())return
    if(result.regions.length){
      preview.src='data:image/png;base64,'+result.data
      preview.width=Math.min(asset.width*3,320)
      preview.hidden=false;preview.style.display='block'
    }else{
      preview.removeAttribute('src');preview.hidden=true;preview.style.display='none'
    }
  }
  const refresh=async()=>{
    const {result,version:current}=await api('protected_regions.list',{assetId:asset.id})
    if(!modal.open||!sameProject())return
    version=current
    const selected=regions.value
    regions.replaceChildren(new Option(t('All protected areas'),''))
    for(const region of result.regions)regions.append(new Option(region.name+' · '+region.pixels+' px',region.id))
    if(result.regions.some(r=>r.id===selected))regions.value=selected
    summary.textContent=result.regions.length?t('Saved areas: {count}',{count:result.regions.length}):t('No protected areas saved yet.')
    updateButtons()
    await setPreview()
  }
  const run=async fn=>{
    if(!modal.open||busy||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true');status.textContent=''
    try{await fn()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const save=button('Save selection as protected',()=>run(async()=>{
    const next=name.value.trim()
    if(!asset.hasSelection||!next)return
    await change('protected_regions.save',{assetId:asset.id,name:next,expectedVersion:version})
    name.value=''
    await refresh()
    status.textContent=t('Protected area saved.')
    nextArea.hidden=false
  }))
  const remove=button('Remove selected protection',()=>run(async()=>{
    if(!regions.value)return
    await change('protected_regions.remove',{assetId:asset.id,regionId:regions.value,expectedVersion:version})
    await refresh()
    status.textContent=t('Protection removed. Artwork unchanged.')
  }))
  save.className='outline';save.disabled=true;remove.disabled=true
  save.style.cssText='min-height:44px;max-width:100%;white-space:normal'
  name.addEventListener('input',updateButtons)
  regions.addEventListener('change',()=>{updateButtons();void run(setPreview)})
  const select=button(asset.hasSelection?'Select another area on canvas':'Select on canvas',()=>{
    if(busy||!modal.open)return
    if(!sameTarget()){status.textContent=t('The current sprite changed. Reopen Protected areas.');return}
    modal.close()
    selectOnCanvas()
  })
  select.className='outline'
  select.style.cssText='min-height:44px;max-width:100%;white-space:normal'
  nextArea.textContent=t('Saved protection stays in place. You can select another area and continue editing.')
  controls.append(save,select,remove,button('Close',()=>modal.close()))
  work.append(caption('Protected area name',name),controls,
    ...(asset.hasSelection?[]:[el('p','Draw a canvas selection first to save a new area.')]),
    caption('Saved protected areas',regions),summary,preview,status,nextArea)
  modal.append(el('h2','Protected areas'),
    el('p','Saved areas are skipped by Detail contrast, Material tones and Material finish. This is not a global drawing lock.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();void run(refresh)
}
