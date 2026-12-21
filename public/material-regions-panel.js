import { t as translate } from './i18n.js'

export function openMaterialRegions({asset,layer,api,change,sameProject,assets=[],t=translate}) {
  const el=(tag,text)=>{
    const node=document.createElement(tag)
    if(text!==undefined) node.textContent=text
    return node
  }
  const select=(label, choices)=>{
    const node=el('select')
    node.setAttribute('aria-label',t(label))
    for(const [value,title] of choices) node.append(new Option(t(title),value))
    const wrap=el('label',t(label)); wrap.className='control'; wrap.append(node)
    return {node,wrap}
  }
  const modal=el('dialog')
  modal.setAttribute('aria-label',t('Suggest material areas'))
  modal.style.cssText='width:min(530px,94vw);max-height:85vh;overflow:auto;padding:16px'
  const status=el('p'), work=el('section'), actions=el('div'), info=el('p'), picture=el('img')
  status.setAttribute('role','status')
  picture.style.cssText='display:block;width:min(225px,62vw);height:auto;image-rendering:pixelated;background:#4a464c'
  picture.alt=t('Proposed areas overlay')
  picture.style.display='none'
  actions.className='row'; actions.style.cssText='gap:8px;flex-wrap:wrap;margin:12px 0'
  const grouping=select('Grouping',[['auto','Automatic'],['connected','Connected shapes'],['color-family','Color families']])
  const combine=select('Selection update',[['replace','Replace current selection'],['add','Add to current selection']])
  const choices=select('Proposed area',[['','Choose an area']]); choices.node.disabled=true
  const prior=el('input'); prior.type='checkbox'
  prior.setAttribute('aria-label',t('Compare with reviewed examples'))
  const priorLabel=el('label',t('Compare with reviewed examples')+' ')
  priorLabel.className='toggle'; priorLabel.prepend(prior)
  let overview, chosen, busy=false
  const base=()=>({assetId:asset.id,layerId:layer.id,mode:grouping.node.value,useExamples:prior.checked})
  const render=(data,active=false)=>{
    picture.alt=t(active?'Chosen area overlay':'Proposed areas overlay')
    picture.src='data:image/png;base64,'+data
    picture.style.display='block'
  }
  const message=(r)=>{
    const type={wood:'Wood',glass:'Glass',metal:'Metal'}[r.material]
    return type ? t(r.evidence==='confirmed-examples'?'{material} (resembles reviewed examples)':'{material} (from layer name)',{material:t(type)}) : t('Unknown material')
  }
  const button=(title,fn)=>{
    const node=el('button',t(title)); node.type='button'; node.addEventListener('click',fn); return node
  }
  const selectNone=()=>{
    chosen=null; accept.disabled=true; info.textContent=''
  }
  const reset=()=>{
    overview=null; selectNone(); status.textContent=''; picture.style.display='none'
    choices.node.replaceChildren(new Option(t('Choose an area'),''))
    choices.node.disabled=true
  }
  const safe=async(fn)=>{
    if(busy||!sameProject()) return
    busy=true; work.inert=true; modal.setAttribute('aria-busy','true')
    try{await fn()}
    catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const scan=button('Find areas',()=>safe(async()=>{
    reset()
    const {result,version}=await api('material_regions.preview',base())
    if(!modal.open||!sameProject()) return
    render(result.data)
    overview={result,version}
    result.regions.forEach((r,i)=>{
      const text=t('Area {number}: {material} ({count} px)',{number:i+1,material:message(r),count:r.pixels})
      choices.node.append(new Option(text,r.id))
    })
    choices.node.disabled=!result.regions.length
    status.textContent=t('{count} proposed areas; {omitted} pixels not included.',{count:result.regions.length,omitted:result.omittedPixels})
    if(prior.checked) status.append(' '+t('Eligible examples: {count}',{count:result.eligibleExamples}))
  }))
  const accept=button('Use as canvas selection',()=>safe(async()=>{
    if(!chosen) return
    try {
      await change('material_regions.select',{...chosen,combine:combine.node.value})
      modal.close()
    } catch(error) { reset();throw error }
  }))
  accept.className='primary'; accept.disabled=true
  choices.node.addEventListener('change',()=>safe(async()=>{
    selectNone()
    if(!overview) return
    const regionId=choices.node.value
    if(!regionId){render(overview.result.data);return}
    const request={...base(),regionId,expectedVersion:overview.version}
    let r
    try { r=await api('material_regions.preview',request) }
    catch(error) { reset();throw error }
    if(!modal.open||!sameProject()) return
    if(r.result.fingerprint!==overview.result.fingerprint){
      reset();throw Error(t('The proposed regions changed; preview again'))
    }
    const item=r.result.regions.find(v=>v.id===regionId)
    render(r.result.data,true)
    info.textContent=message(item)
    if(item.samples?.length){
      const names=item.samples.map(sample=>assets.find(a=>a.id===sample.assetId)?.name).filter(Boolean)
      if(names.length) info.append(' '+t('Compared with: {names}',{names:names.join(', ')}))
    }
    chosen={...request,fingerprint:r.result.fingerprint}
    accept.disabled=false
  }))
  grouping.node.addEventListener('change',reset)
  prior.addEventListener('change',reset)
  actions.append(scan,accept,button('Close',()=>modal.close()))
  work.append(grouping.wrap,priorLabel,choices.wrap,...(asset.hasSelection?[combine.wrap]:[]),actions,picture,info,status)
  modal.append(el('h2',t('Suggest material areas')),
    el('p',t('Review the proposed pixels before selecting them. Names can come from layer labels or match reviewed examples. Check every suggestion. No artwork changes.')),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  modal.showModal()
}
