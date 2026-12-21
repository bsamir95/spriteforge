import { errorText, t } from './i18n.js'

const lightness=value=>[1,3,5].reduce((sum,i,n)=>sum+[.2126,.7152,.0722][n]*Number.parseInt(value.slice(i,i+2),16),0)

export function openProjectMaterials({ dialog, api, change, sameProject }) {
  dialog('Project material ramps','palette','',undefined,undefined,true)
  const form=document.querySelector('dialog form')
  const body=form.querySelector('.content'), err=body.querySelector('#err')
  const live=()=>form.isConnected&&form.closest('dialog').open&&sameProject()
  const el=(tag,key)=>{const n=document.createElement(tag);if(key)n.textContent=t(key);return n}
  const wrapped=(key,input)=>{
    const label=el('label',key)
    label.className='control';input.setAttribute('aria-label',t(key));label.append(input)
    return label
  }
  const material=el('select')
  const keyLabel=wrapped('Profile material',material)
  const intro=el('p','Save four colors from darkest to lightest. This changes the profile, not existing artwork.')
  const lockHint=el('p','With a locked palette, include every tone you use: tones 1, 3 and 4 in three-tone mode, or all four in four-tone mode.')
  lockHint.className='muted'
  const colors=el('div');colors.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:8px'
  const inputs=[]
  for(const key of ['Darkest','Lower midtone','Upper midtone','Lightest']){
    const input=el('input');input.type='color';input.style.cssText='width:100%;min-height:36px'
    inputs.push(input);colors.append(wrapped(key,input))
  }
  const state=el('p');state.setAttribute('role','status')
  const actions=el('div');actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap'
  const save=el('button','Save material to profile'), remove=el('button','Remove profile override'), restore=el('button','Load defaults')
  for(const button of [save,remove,restore])button.type='button'
  save.className='primary'
  actions.append(save,restore,remove)
  const editor=el('section');editor.hidden=true;editor.append(keyLabel,colors,actions,lockHint)
  body.insertBefore(intro,err);body.insertBefore(editor,err);body.insertBefore(state,err)
  let defaults,ramps,version,busy=false
  const set=tone=>inputs.forEach((n,i)=>{n.value=tone[i]})
  const update=()=>{
    material.disabled=save.disabled=restore.disabled=busy
    remove.disabled=busy||!Object.hasOwn(ramps,material.value)
  }
  const select=()=>{
    const custom=ramps[material.value]
    set(custom??defaults[material.value])
    state.textContent=t(custom?'Saved in this profile.':'Default colors. Save to use them as a profile override.')
    err.textContent='';update()
  }
  const commit=async(next)=>{
    if(busy||!live())return
    busy=true;update();err.textContent=''
    try{
      await change('style.update',{patch:{materials:next},expectedVersion:version})
      if(live()){
        const current=await api('style_profile.export')
        if(!live())return
        // Use this snapshot's materials and version together, even after another edit.
        ramps=current.result.profile.style.materials
        version=current.version
        select()
      }
    }catch(error){if(live())err.textContent=errorText(error)}
    finally{busy=false;if(live())update()}
  }
  material.addEventListener('change',select)
  restore.addEventListener('click',()=>{set(defaults[material.value]);state.textContent=t('Defaults loaded, not saved yet.')})
  save.addEventListener('click',()=>{
    const tones=inputs.map(n=>n.value)
    if(tones.some((color,i)=>i&&lightness(color)<=lightness(tones[i-1]))){
      err.textContent=t('Each tone must be lighter than the previous one.')
      return
    }
    void commit({...ramps,[material.value]:tones})
  })
  remove.addEventListener('click',()=>{
    const next={...ramps};delete next[material.value];void commit(next)
  })
  state.textContent=t('Loading project materials…')
  void Promise.all([api('material.list',{defaultsOnly:true}),api('style_profile.export')]).then(([catalog,current])=>{
    if(!live())return
    defaults=catalog.result.materials;ramps=current.result.profile.style.materials;version=current.version
    for(const key of Object.keys(defaults)){
      const name=key[0].toUpperCase()+key.slice(1)
      material.append(new Option(t(name),key))
    }
    material.value=Object.hasOwn(defaults,'wood')?'wood':material.options[0].value
    editor.hidden=false
    select()
  }).catch(error=>{if(live()){state.textContent='';err.textContent=errorText(error)}})
}
