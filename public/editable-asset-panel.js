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
export function openEditableAssetImport({api,change,sameProject,t=translate}){
  const el=(tag,key)=>{
    const n=document.createElement(tag)
    if(key)n.textContent=t(key)
    return n
  }
  const modal=el('dialog'), form=el('div'), actions=el('div'), report=el('p'), preview=el('div')
  modal.setAttribute('aria-label',t('Import editable asset ZIP'))
  modal.style.cssText='width:min(540px,92vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:12px 0'
  report.setAttribute('role','status')
  const file=el('input')
  Object.assign(file,{type:'file',accept:'.zip,application/zip'})
  file.style.maxWidth='100%'
  const label=el('label','Editable asset ZIP')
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
  const inspect=btn('Preview editable asset',()=>void run(async()=>{
    update()
    const archive=file.files?.[0]
    if(!archive)return
    if(archive.size>18000000)throw Error('Editable asset ZIP exceeds 18 MB')
    const data=await asBase64(archive)
    if(!modal.open||!sameProject()||file.files?.[0]!==archive)return
    const {result,version}=await api('editable_asset.preview',{data})
    if(!modal.open||!sameProject()||file.files?.[0]!==archive)return
    const image=el('img')
    image.alt=t('Editable asset at original size')
    image.src='data:image/png;base64,'+result.data
    image.width=result.metadata.width;image.height=result.metadata.height
    image.style.cssText='max-width:100%;height:auto;display:block;image-rendering:pixelated;background:repeating-conic-gradient(#414846 0% 25%,#343a38 0% 50%) 0 0 / 12px 12px'
    const title=el('h3');title.textContent=result.metadata.name;title.style.overflowWrap='anywhere'
    const description=el('p');description.textContent=t('{w} × {h} px · {layers} editable layers · {protected} protected areas',{
      w:result.metadata.width,h:result.metadata.height,layers:result.metadata.layerCount,protected:result.metadata.protectedRegionCount,
    })
    preview.append(title,image,description)
    approved={data,fingerprint:result.fingerprint,expectedVersion:version}
    restore.disabled=false
    report.textContent=t('Ready to import a new editable copy.')
  }))
  const restore=btn('Import as editable copy',()=>void run(async()=>{
    if(!approved)return
    try{await change('editable_asset.restore',approved,true,'Editable asset imported.');modal.close()}
    catch(error){update();throw error}
  }))
  restore.className='primary'
  file.addEventListener('change',update)
  actions.append(inspect,restore,btn('Close',()=>modal.close()))
  form.append(label,actions,report,preview)
  modal.append(el('h2','Import editable asset ZIP'),
    el('p','Preview a single layered asset before adding it to this project. Existing assets and the project palette stay unchanged.'),form)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();update()
}
