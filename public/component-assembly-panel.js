import { t as translate } from './i18n.js'

export function supportsComponentAssembly(a,sourceOnly=false){
  return Boolean(a&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.skeleton&&!a.rigs?.length&&!a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&
    !Object.keys(a.frames[0].overrides??{}).length&&!a.layers.some(l=>l.hasMask||l.vector||l.attachment||l.blend!=='normal'||!Number.isInteger(l.x)||!Number.isInteger(l.y))&&(sourceOnly||a.layers.length<24))
}
export function openComponentAssembly({asset,assets,api,change,getVersion,sameProject,t=translate}){
  const el=(tag,value)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=t(value);return node}
  const field=(label,node)=>{const row=el('label',label);row.className='control';node.setAttribute('aria-label',t(label));row.append(node);return row}
  const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b}
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const dialog=el('dialog'), work=el('section'), status=el('p'), pictures=el('div'), layerList=el('fieldset')
  dialog.setAttribute('aria-label',t('Component assembly'));dialog.style.cssText='width:min(540px,92vw);max-height:85vh;overflow:auto'
  pictures.style.cssText='display:flex;flex-wrap:wrap;gap:8px';status.setAttribute('role','status')
  const sources=assets.filter(a=>supportsComponentAssembly(a,true)&&a.width===asset.width&&a.height===asset.height&&
    ['pixelScale','worldScale','tileSize','perspective'].every(k=>a[k]===undefined||asset[k]===undefined||a[k]===asset[k]))
  const source=el('select')
  source.append(...sources.map(a=>new Option(a.name,a.id)))
  source.value=asset.id
  const dx=num(0,-256,256),dy=num(0,-256,256),index=num(asset.layers.length,0,asset.layers.length)
  const initialVersion=getVersion()
  let approved=null
  const clear=()=>{approved=null;commit.disabled=true;pictures.replaceChildren();status.textContent=''}
  const safe=async fn=>{if(work.inert)return;work.inert=true;try{await fn()}catch(e){clear();status.textContent=e.message??String(e)}finally{work.inert=false}}
  const picked=()=>[...layerList.querySelectorAll('input:checked')].map(i=>i.value)
  const preview=button('Preview assembly',()=>safe(async()=>{
    clear()
    if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Component assembly.'))
    if(![dx,dy,index].every(v=>v.reportValidity()))return
    const layerIds=picked()
    if(!layerIds.length||layerIds.length>8||asset.layers.length+layerIds.length>24)throw Error(t('Choose 1–8 layers, up to 24 total layers.'))
    const args={assetId:asset.id,sourceAssetId:source.value,layerIds,dx:dx.valueAsNumber,dy:dy.valueAsNumber,insertIndex:index.valueAsNumber,expectedVersion:initialVersion}
    const {result,version}=await api('component_assembly.preview',args)
    if(!dialog.open)return
    if(version!==initialVersion||getVersion()!==version||!sameProject())throw Error(t('Project changed; reopen Component assembly.'))
    for(const [data,label] of [[result.before,'Original appearance'],[result.after,'Effect preview']]){
      const f=el('figure');f.style.margin='0';const img=el('img')
      img.src='data:image/png;base64,'+data;img.alt=t(label);img.style.cssText='width:clamp(90px,24vw,172px);image-rendering:pixelated;background:#777'
      f.append(img,el('figcaption',label));pictures.append(f)
    }
    approved={...args,fingerprint:result.fingerprint}
    commit.disabled=false
    status.textContent=t('Copied layers: {copiedLayers}. Changed pixels: {changedPixels}. Total layers: {layerCount}.',result.metrics)
  }))
  const commit=button('Create assembled draft',()=>safe(async()=>{
    if(!approved)return
    if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Component assembly.'))
    const checked=approved;clear()
    await change('component_assembly.apply',checked,true)
    dialog.close()
  }));commit.className='primary';commit.disabled=true
  function refreshLayers(){
    clear();layerList.replaceChildren(el('legend','Visible source layers'))
    const a=sources.find(a=>a.id===source.value)
    for(const layer of a?.layers.filter(l=>l.visible&&l.opacity>0)??[]){
      const box=el('input');box.type='checkbox';box.value=layer.id;box.setAttribute('aria-label',layer.name)
      const row=el('label');row.className='toggle';row.append(box,document.createTextNode(layer.name));layerList.append(row)
    }
  }
  source.addEventListener('change',refreshLayers)
  work.addEventListener('input',clear);work.addEventListener('change',clear)
  work.append(field('Source asset',source),layerList,field('X offset',dx),field('Y offset',dy),field('Layer insertion index (bottom = 0)',index),preview,commit,pictures)
  dialog.append(el('h2','Component assembly'),el('p','Copy selected editable layers into a new draft without scaling. Both original assets stay unchanged.'),
    el('p','Review pivot, native anchor and collision after assembly; they are not adjusted automatically.'),work,status,button('Close',()=>dialog.close()))
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog);dialog.showModal();refreshLayers()
}
