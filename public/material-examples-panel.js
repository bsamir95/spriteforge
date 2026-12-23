import { t as translate } from './i18n.js'

const labels={grass:'Grass',soil:'Soil',water:'Water',stone:'Stone',wood:'Wood',sand:'Sand',snow:'Snow',ice:'Ice',metal:'Metal',glass:'Glass',fabric:'Fabric',leather:'Leather',ceramic:'Ceramic',leaves:'Leaves',bark:'Bark',mud:'Mud',marble:'Marble',brick:'Brick',other:'Other / not a supported material'}
const oldLabels=['wood','glass','metal','other']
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
  const descriptor=el('select'),descriptorLabel=el('label','Material example method')
  descriptorLabel.className='control';descriptorLabel.append(descriptor)
  descriptor.append(new Option(t('Appearance v2 (experimental)'),'appearance-v2'),new Option(t('Legacy examples (wood, glass, metal)'),'legacy'))
  const refill=()=>{choices.replaceChildren(new Option(t('Choose material'),''))
    for(const [value,name] of Object.entries(labels))if(descriptor.value==='appearance-v2'||oldLabels.includes(value))choices.append(new Option(t(name),value))
  }
  refill()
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
      item.textContent=t('{material} example, {count} px',{material:t(labels[sample.material]??sample.material),count:sample.pixels})+' · '+t(sample.appearanceVersion===2?'Appearance v2 (experimental)':'Legacy example')+' '
      if(sample.appearanceVersion===2)item.append(t(' · {count} local prototypes',{count:sample.adjacencyPrototypeCount??0})+' ')
      item.append(button('Forget example',()=>run(async()=>{
        await change('material_samples.remove',{assetId:asset.id,exampleId:sample.id,expectedVersion:version})
        await load()
      })))
      list.append(item)
    }
    status.textContent=t('Confirmed examples in project: {count}',{count:r.result.total})+' · '+t('Appearance v2: {newCount}; legacy only: {oldCount}',{newCount:r.result.appearanceExamples??0,oldCount:r.result.legacyOnlyExamples??r.result.total})
    if(r.result.appearanceExamples>0)status.append(' '+t('Local prototype examples: {count}. Reconfirm earlier v2 samples if they lack local prototypes.',{count:r.result.adjacencyAppearanceExamples??0}))
    if(!r.result.appearanceExamples)status.append(' '+t('Teach v2 examples from separate source assets; old-only examples are not used by the new material suggestion.'))
  }
  const save=button('Save reviewed example',()=>run(async()=>{
    if(!asset.hasSelection||!choices.value||version===undefined) return
    await change('material_samples.add',{assetId:asset.id,layerId:layer.id,material:choices.value,expectedVersion:version,confirmed:true,...(descriptor.value==='appearance-v2'?{descriptor:'appearance-v2'}:{})})
    choices.value=''
    save.disabled=true
    await load()
  }))
  save.className='primary';save.disabled=true
  choices.disabled=!asset.hasSelection
  choices.addEventListener('change',()=>{save.disabled=!choices.value||!asset.hasSelection})
  descriptor.addEventListener('change',()=>{refill();save.disabled=true})
  descriptor.disabled=!asset.hasSelection
  const actions=el('div');actions.className='row'
  actions.append(save,button('Close',()=>modal.close()))
  work.append(descriptorLabel,instructions,el('p','Use clean, visible material pixels only. Confirm examples from at least two independent source assets per material.'),actions,list,status)
  modal.append(el('h2','Material examples'),el('p',asset.hasSelection?
    'Save an example only if you have checked what material is inside the selected area. This does not change artwork.':
    'Select a material area to add an example. You can review or forget saved examples here.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  modal.showModal()
  run(load)
}
