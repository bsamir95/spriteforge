import { t as translate } from './i18n.js'
import { supportsPixelEffects } from './pixel-effects-panel.js'

export const supportsMaterialFinish = (asset,layer) => supportsPixelEffects(asset,layer) &&
  asset.width <= 256 && asset.height <= 256 && !layer.locked && !asset.sceneStage

export function openMaterialFinish({ asset, layer, style, api, change, sameProject, t=translate }) {
  const el=(tag,text) => {
    const node=document.createElement(tag)
    if(text!==undefined) node.textContent=t(text)
    return node
  }
  const modal=el('dialog')
  modal.setAttribute('aria-label',t('Material finish'))
  modal.style.cssText='width:min(570px,94vw);max-height:85vh;overflow:auto;padding:16px'
  const controls=el('div'), fields=el('div'), pictures=el('div'), status=el('p'), actions=el('div')
  fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px;margin:12px 0'
  actions.style.cssText='flex-wrap:wrap;gap:8px;margin:0 0 12px'
  status.setAttribute('role','status')
  pictures.style.cssText='display:flex;flex-wrap:wrap;gap:12px'
  actions.className='row'
  const select=(options)=> {
    const node=el('select')
    for(const [value,label] of options) node.append(new Option(t(label),value))
    return node
  }
  const label=(text,input)=>{
    const node=el('label',text)
    input.setAttribute('aria-label',t(text))
    node.className='control'
    node.append(input)
    return node
  }
  const pick=select([['wood','Wood'],['glass','Glass'],['metal','Metal']])
  const light=select([['top-left','Top left'],['top-right','Top right'],['project','From project profile']])
  const scope=el('p')
  scope.className='muted'
  const updateScope=()=>{
    scope.hidden=light.value!=='project'
    scope.textContent=t('Uses only the profile’s light direction ({direction}). Camera, material and strength do not change.',{direction:style?.lighting??t('Not set')})
  }
  const strength=el('input')
  Object.assign(strength,{type:'number',min:10,max:100,step:1,value:65,required:true})
  const button=(title,callback)=>{
    const node=el('button',title)
    node.type='button'
    node.addEventListener('click',callback)
    return node
  }
  let approved, busy=false
  const clear=()=>{
    approved=null
    apply.disabled=true
    pictures.replaceChildren()
    status.textContent=''
  }
  const run=async(fn)=>{
    if(busy) return
    busy=true
    controls.inert=true
    modal.setAttribute('aria-busy','true')
    try { await fn() }
    catch(error) { if(modal.open) status.textContent=t(error?.message??String(error)) }
    finally { busy=false; controls.inert=false; modal.removeAttribute('aria-busy') }
  }
  const preview=button('Preview finish',()=>run(async()=>{
    clear()
    if(!sameProject() || !strength.reportValidity()) return
    const args={assetId:asset.id,layerId:layer.id,material:pick.value,strength:strength.valueAsNumber,
      ...(light.value==='project'?{lightSource:'project'}:{light:light.value})}
    const {result,version}=await api('material_finish.preview',args)
    if(!modal.open || !sameProject()) return
    for(const [data,title] of [[result.before,'Before finish'],[result.after,'After finish']]) {
      const fig=el('figure')
      fig.style.margin='0'
      const img=el('img'),detail=el('img')
      img.src=detail.src='data:image/png;base64,'+data
      img.alt=t(title)+' · 1×';detail.alt=t(title)+' · '+t('Enlarged view')
      img.style.cssText='max-width:100%;image-rendering:pixelated;background:#57535a;display:block'
      img.width=asset.width
      detail.style.cssText='max-width:100%;image-rendering:pixelated;background:#57535a;display:block;margin-top:8px'
      detail.width=Math.max(asset.width,Math.min(asset.width*3,170))
      fig.style.maxWidth='100%'
      fig.append(el('figcaption',title),img,detail)
      pictures.append(fig)
    }
    if(!result.changedPixels) {
      status.textContent=t('This finish does not visibly change the selection')
      return
    }
    status.textContent=t('Pixels changed: {count}',{count:result.changedPixels})
    if(result.lighting)status.textContent+=' '+t('Lighter: {lighter}; darker: {darker}; protected: {protected}.',{
      lighter:result.lighting.lighter,darker:result.lighting.darker,protected:result.lighting.protectedPixels,
    })
    if(result.lightSource==='project')status.textContent+=' '+t('Applied profile light: {direction}.',{direction:t(result.light==='top-right'?'Top right':'Top left')})
    approved={...args,fingerprint:result.fingerprint,expectedVersion:version}
    apply.disabled=false
  }))
  const apply=button('Save as editable copy',()=>run(async()=>{
    if(!approved || !sameProject()) return
    try { await change('material_finish.apply',approved,true); modal.close() }
    catch(error) { clear(); throw error }
  }))
  apply.className='primary'
  const close=button('Close',()=>modal.close())
  actions.append(preview,apply,close)
  fields.append(label('Material',pick),label('Light direction',light),label('Strength (%)',strength))
  controls.append(fields,scope,actions)
  light.addEventListener('change',updateScope)
  updateScope()
  controls.addEventListener('input',clear)
  controls.addEventListener('change',clear)
  modal.append(el('h2','Material finish'),el('p','The selected area is treated as one material. Pick its type; the tool does not recognize objects. The original stays unchanged.'),controls,pictures,status)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  clear()
  modal.showModal()
}
