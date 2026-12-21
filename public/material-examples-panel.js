import { t as translate } from './i18n.js'

const labels={wood:'Wood',glass:'Glass',metal:'Metal',other:'Other / not a supported material'}
export function openMaterialExamples({ asset,layer,api,change,sameProject,t=translate }) {
  const el=(tag,label)=>{
    const node=document.createElement(tag)
    if(label!==undefined)node.textContent=t(label)
    return node
  }
  const modal=el('dialog')
  modal.setAttribute('aria-label',t('Material examples'))
  modal.style.cssText='width:min(530px,94vw);max-height:85vh;overflow:auto;padding:16px'
  const work=el('section'), choices=el('select'), instructions=el('label','Reviewed material'), list=el('ul'), status=el('p')
  choices.setAttribute('aria-label',t('Reviewed material'))
  instructions.className='control'
  choices.append(new Option(t('Choose material'),''))
  for(const [value,name] of Object.entries(labels)) choices.append(new Option(t(name),value))
  instructions.append(choices)
  status.setAttribute('role','status')
  let busy=false, version
  const button=(title,fn)=>{
    const node=el('button',title)
    node.type='button'
    node.addEventListener('click',fn)
    return node
  }
  const run=async(fn)=>{
    if(busy||!sameProject())return
    busy=true;work.inert=true
    try{await fn()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false}
  }
  const load=async()=>{
    const r=await api('material_samples.list',{assetId:asset.id})
    if(!modal.open||!sameProject())return
    version=r.version
    list.replaceChildren()
    for(const sample of r.result.examples){
      const item=el('li')
      item.textContent=t('{material} example, {count} px',{material:t(labels[sample.material]),count:sample.pixels})+' '
      item.append(button('Forget example',()=>run(async()=>{
        await change('material_samples.remove',{assetId:asset.id,exampleId:sample.id,expectedVersion:version})
        await load()
      })))
      list.append(item)
    }
    status.textContent=t('Confirmed examples in project: {count}',{count:r.result.total})
  }
  const save=button('Save reviewed example',()=>run(async()=>{
    if(!asset.hasSelection||!choices.value||version===undefined) return
    await change('material_samples.add',{assetId:asset.id,layerId:layer.id,material:choices.value,expectedVersion:version,confirmed:true})
    choices.value=''
    save.disabled=true
    await load()
  }))
  save.className='primary';save.disabled=true
  choices.disabled=!asset.hasSelection
  choices.addEventListener('change',()=>{save.disabled=!choices.value||!asset.hasSelection})
  const actions=el('div');actions.className='row'
  actions.append(save,button('Close',()=>modal.close()))
  work.append(instructions,actions,list,status)
  modal.append(el('h2','Material examples'),el('p',asset.hasSelection?
    'Save an example only if you have checked what material is inside the selected area. This does not change artwork.':
    'Select a material area to add an example. You can review or forget saved examples here.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  modal.showModal()
  run(load)
}
