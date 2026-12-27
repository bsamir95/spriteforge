import { bindAssetPickerSearch } from './asset-search.js'
import {t as translate} from './i18n.js'

export function supportsEditableAssetExport(a){
  return !!a&&a.frames?.length===1&&a.layers?.length>0&&a.layers.length<=24&&a.width<=256&&a.height<=256&&
    !(a.protectedRegionCount>8)&&!a.styleFamily&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&!a.clips?.length&&
    a.layers.every(l=>!l.vector&&!l.attachment)&&!Object.keys(a.frames[0].overrides??{}).length
}
function asBase64(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result).split(',')[1])
    reader.onerror=reader.onabort=()=>reject(Error('Could not read editable asset ZIP'))
    reader.readAsDataURL(file)
  })
}
export function openEditableAssetImport({api,change,sameProject,kit=false,afterImport,t=translate}){
  const tool=kit?'editable_kit':'editable_asset'
  const dialogTitle=kit?'Import editable kit ZIP':'Import editable asset ZIP'
  const el=(tag,key)=>{
    const n=document.createElement(tag)
    if(key)n.textContent=t(key)
    return n
  }
  const modal=el('dialog'), form=el('div'), actions=el('div'), report=el('p'), preview=el('div')
  modal.setAttribute('aria-label',t(dialogTitle))
  modal.style.cssText='width:min(540px,92vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0'
  report.setAttribute('role','status')
  const file=el('input')
  Object.assign(file,{type:'file',accept:'.zip,application/zip'})
  file.style.maxWidth='100%'
  const label=el('label',kit?'Editable kit ZIP':'Editable asset ZIP')
  label.className='control';label.append(file)
  let approved,busy=false
  const btn=(text,fn)=>{
    const b=el('button',text);b.type='button';b.style.minHeight='40px';b.addEventListener('click',fn);return b
  }
  const update=()=>{
    approved=null
    restore.disabled=true
    inspect.disabled=!file.files?.length
    report.textContent=''
    preview.replaceChildren()
  }
  async function run(fn){
    if(busy||!modal.open||!sameProject())return
    busy=true;form.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}
    catch(error){if(modal.open)report.textContent=t(error?.message??String(error))}
    finally{busy=false;form.inert=false;modal.removeAttribute('aria-busy')}
  }
  const inspect=btn(kit?'Preview editable kit':'Preview editable asset',()=>void run(async()=>{
    update()
    const archive=file.files?.[0]
    if(!archive)return
    if(archive.size>18000000)throw Error('Editable asset ZIP exceeds 18 MB')
    const data=await asBase64(archive)
    if(!modal.open||!sameProject()||file.files?.[0]!==archive)return
    const {result,version}=await api(tool+'.preview',{data})
    if(!modal.open||!sameProject()||file.files?.[0]!==archive)return
    const image=el('img')
    image.alt=t(kit?'Editable kit preview':'Editable asset at original size')
    image.src='data:image/png;base64,'+result.data
    if(!kit){image.width=result.metadata.width;image.height=result.metadata.height}
    image.style.cssText='max-width:100%;height:auto;display:block;image-rendering:pixelated;background:repeating-conic-gradient(#414846 0% 25%,#343a38 0% 50%) 0 0 / 12px 12px'
    const title=el('h3');title.textContent=result.metadata.name;title.style.overflowWrap='anywhere'
    const writeInfo=m=>t('{w} × {h} px · {layers} editable layers · {protected} protected areas',{
      w:m.width,h:m.height,layers:m.layerCount,protected:m.protectedRegionCount,
    })
    preview.append(title,image)
    if(kit){
      const list=el('ol')
      list.style.cssText='max-height:155px;overflow:auto;overflow-wrap:anywhere;padding-inline-start:23px'
      for(const m of result.metadata.items){
        const row=el('li'), name=el('strong'), info=el('small')
        name.textContent=m.name;info.textContent=writeInfo(m);info.style.display='block'
        row.append(name,info);list.append(row)
      }
      preview.append(list)
    }else{
      const description=el('p');description.textContent=writeInfo(result.metadata);preview.append(description)
    }
    approved={data,fingerprint:result.fingerprint,expectedVersion:version}
    restore.disabled=false
    report.textContent=kit?t('{count} editable assets ready. The kit imports in one step.',{count:result.metadata.count}):t('Ready to import a new editable copy.')
  }))
  const restore=btn(kit?'Import entire editable kit':'Import as editable copy',()=>void run(async()=>{
    if(!approved)return
    try{
      const result=await change(tool+'.restore',approved,!kit,kit?'Editable kit imported.':'Editable asset imported.')
      modal.close()
      if(kit&&sameProject())await afterImport?.(result)
    }
    catch(error){update();throw error}
  }))
  restore.className='primary'
  file.addEventListener('change',update)
  actions.append(inspect,restore,btn('Close',()=>modal.close()))
  form.append(label,actions,report,preview)
  modal.append(el('h2',dialogTitle),
    el('p',kit?'Preview all members before import. Existing assets and the project palette stay unchanged. One Undo removes the entire kit.':'Preview a single layered asset before adding it to this project. Existing assets and the project palette stay unchanged.'),form)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();update()
}

export function openEditableKitExport({assets,assetId,api,download,sameProject,t=translate}){
  const el=(tag,key)=>{
    const n=document.createElement(tag)
    if(key)n.textContent=t(key)
    return n
  }
  const modal=el('dialog'), form=el('form'), list=el('fieldset'), feedback=el('p'), actions=el('div')
  modal.setAttribute('aria-label',t('Export editable kit ZIP'))
  modal.style.cssText='width:min(540px,92vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
  list.className='asset-picker-list'
  list.style.margin='12px 0'
  list.append(el('legend','Choose 2–6 static assets'))
  const label=el('label','Kit name'),name=el('input')
  name.required=true;name.maxLength=96;name.value=t('Editable kit');label.className='control';label.append(name)
  const searchLabel=el('label','Search assets'),search=el('input'),searchCount=el('p')
  searchLabel.className='control'
  search.type='search';search.autocomplete='off';searchLabel.append(search)
  searchCount.className='muted';searchCount.setAttribute('role','status')
  const selected=new Set(),eligible=assets.filter(supportsEditableAssetExport)
  const items=[]
  for(const asset of eligible){
    const row=el('label'),box=el('input'),title=el('span')
    row.className='asset-picker-row'
    box.type='checkbox';title.textContent=asset.name
    row.append(box,title);list.append(row);items.push({asset,row,box})
    if(asset.id===assetId){box.checked=true;selected.add(asset.id)}
    box.addEventListener('change',()=>{
      if(box.checked)selected.add(asset.id)
      else selected.delete(asset.id)
      reflect()
    })
  }
  const submit=el('button','Download editable kit'),cancel=el('button','Close')
  submit.type='submit';submit.className='primary'
  cancel.type='button';cancel.onclick=()=>modal.close()
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:12px'
  actions.append(submit,cancel)
  feedback.setAttribute('role','status')
  let busy=false
  const refreshSearch=bindAssetPickerSearch({input:search,status:searchCount,items,list,t})
  function reflect(){
    for(const {box} of items)box.disabled=!box.checked&&selected.size>=6
    refreshSearch()
    submit.disabled=selected.size<2
    feedback.textContent=eligible.length<2?t('Add at least two supported static assets.'):t('{count} of 6 assets selected.',{count:selected.size})
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(busy||selected.size<2||!sameProject()||!name.value.trim())return
    busy=true;form.inert=true;modal.setAttribute('aria-busy','true')
    try{
      const {result}=await api('editable_kit.export',{assetIds:[...selected],name:name.value.trim()})
      if(modal.open&&sameProject()){download(result);modal.close()}
    }catch(error){if(modal.open)feedback.textContent=t(error?.message??String(error))}
    finally{busy=false;form.inert=false;modal.removeAttribute('aria-busy')}
  }
  form.append(el('p','Keep the layers of several sprites in one ZIP. Scene layouts, animation and project history are not included.'),label,searchLabel,searchCount,list,feedback,actions)
  modal.append(el('h2','Export editable kit ZIP'),form)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();reflect()
}
