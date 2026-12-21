import { t as translate } from './i18n.js'

const roles=['Shadow','Midtone','Highlight']
const format='spriteforge-material-ramp'
const ink=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)
export function openMaterialRamp({asset,layer,style,api,change,sameProject,t=translate}) {
  const el=(tag,key)=>{const node=document.createElement(tag);if(key)node.textContent=t(key);return node}
  const modal=el('dialog'), work=el('div'), fields=el('div'), slots=el('div'), actions=el('div'), pictures=el('div'), status=el('p')
  modal.setAttribute('aria-label',t('Material tones'))
  modal.style.cssText='width:min(630px,94vw);max-height:86vh;overflow:auto;padding:16px'
  actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap;margin-top:12px'
  slots.style.cssText='display:grid;grid-template-columns: minmax(72px,1fr) repeat(2,minmax(96px,1fr));gap:8px;align-items:center'
  pictures.style.cssText='display:flex;gap:16px;flex-wrap:wrap;margin-top:10px'
  status.setAttribute('role','status')
  const input=(key,value='')=>{
    const n=el('input');n.setAttribute('aria-label',t(key));n.value=value;return n
  }
  const colorInput=(key,index,target)=>{
    let n
    if(target&&style.locked){
      n=el('select');n.append(new Option(t('Choose a palette color'),''))
      for(const c of style.palette)n.append(new Option(c,c.toLowerCase()))
      n.setAttribute('aria-label',t(key));n.required=true
    }else{
      n=input(key,target?['#442624','#7c5037','#c19462'][index]:'')
      Object.assign(n,{placeholder:'#rrggbb',maxLength:7,pattern:'#[a-fA-F0-9]{6}',required:true})
    }
    return n
  }
  const name=input('Tone recipe name',t('Wood tones'));name.maxLength=64;name.required=true
  const title=el('label','Tone recipe name');title.className='control';title.append(name)
  const upload=el('input');upload.type='file';upload.accept='.json,application/json';upload.setAttribute('aria-label',t('Load tone recipe JSON'))
  const uploadLabel=el('label','Load tone recipe JSON');uploadLabel.className='control';uploadLabel.append(upload)
  const sources=[],targets=[]
  slots.append(el('strong','Tone'),el('strong','Current color'),el('strong','New color'))
  for(const [i,role] of roles.entries()){
    slots.append(el('span',role))
    const src=colorInput(['Current shadow color','Current midtone color','Current highlight color'][i],i,false)
    const dst=colorInput(['New shadow color','New midtone color','New highlight color'][i],i,true)
    sources.push(src);targets.push(dst);slots.append(src,dst)
  }
  let approved,busy=false,activeSource=0,swatches=[]
  const chooser=el('section'), pickerRole=el('div'), pickerColors=el('div'), pickerSummary=el('p')
  chooser.setAttribute('aria-label',t('Colors in selection'))
  chooser.style.cssText='margin:12px 0;padding:10px;border:1px solid var(--line,#505555);border-radius:8px'
  pickerRole.className='row';pickerRole.style.cssText='gap:6px;flex-wrap:wrap'
  pickerColors.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;max-height:170px;overflow:auto'
  pickerSummary.setAttribute('role','status')
  const button=(key,fn)=>{const node=el('button',key);node.type='button';node.addEventListener('click',fn);return node}
  const reset=()=>{
    approved=null;apply.disabled=true;download.disabled=true;status.textContent='';pictures.replaceChildren()
  }
  const run=async fn=>{
    if(busy||!modal.open||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const activate=n=>{
    activeSource=n
    roleButtons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(n===i))
      b.classList.toggle('primary',n===i)
    })
  }
  const roleButtons=roles.map((key,i)=>button(key,()=>activate(i)))
  pickerRole.setAttribute('aria-label',t('Choose a source tone'))
  pickerRole.append(...roleButtons)
  const renderPicker=()=>{
    pickerColors.replaceChildren()
    for(const {color,pixels,protectedPixels} of swatches){
      const b=button('',()=>{
        const picked=activeSource
        sources[picked].value=color
        reset()
        const next=[1,2].map(offset=>(picked+offset)%3).find(i=>!sources[i].value)
        if(next!==undefined)activate(next)
        markSwatches()
      })
      b.setAttribute('aria-label',t('Use color {color}, {pixels} available pixels',{color,pixels}))
      b.title=t('{color}: {pixels} available; {protected} protected.',{color,pixels,protected:protectedPixels})
      b.dataset.sourceSwatch=color
      b.style.cssText='display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:4px 8px'
      const sample=el('span')
      sample.setAttribute('aria-hidden','true')
      sample.style.cssText='display:block;width:16px;height:16px;border:1px solid #9ca3a0;border-radius:3px;background:'+color
      const label=el('span');label.textContent=color+' · '+pixels
      b.append(sample,label);pickerColors.append(b)
    }
    markSwatches()
  }
  const markSwatches=()=>{
    const picked=new Set(sources.map(n=>n.value.toLowerCase()))
    for(const b of pickerColors.children)b.style.borderColor=picked.has(b.dataset.sourceSwatch)?'#a895ed':''
  }
  sources.forEach(n=>n.addEventListener('input',markSwatches))
  const loadSwatches=async()=>{
    try{
      const {result}=await api('material_ramp.source_swatches',{assetId:asset.id,layerId:layer.id})
      if(!modal.open||!sameProject())return
      swatches=result.swatches.filter(r=>ink(r.color))
      renderPicker()
      pickerSummary.textContent=!swatches.length?t('No selectable colors in this area.'):
        result.omittedColors?t('{shown} colors shown; {omitted} more. You can still enter a color manually.',{shown:swatches.length,omitted:result.omittedColors}):
        t('{shown} available colors. Pick one for the active tone.',{shown:swatches.length})
    }catch(error){
      if(modal.open)pickerSummary.textContent=t(error?.message??String(error))
    }
  }
  const refresh=button('Refresh source colors',()=>void run(loadSwatches))
  sources.forEach((n,i)=>n.addEventListener('focus',()=>activate(i)))
  chooser.append(el('strong','Colors in selection'),pickerRole,pickerColors,pickerSummary,refresh)
  activate(0)
  const compare=button('Compare material tones',()=>run(async()=>{
    reset()
    if(![name,...sources,...targets].every(c=>c.reportValidity()))return
    const recipe={format,version:1,name:name.value.trim(),tones:targets.map(n=>n.value.toLowerCase())}
    const args={assetId:asset.id,layerId:layer.id,sourceColors:sources.map(n=>n.value.toLowerCase()),recipe}
    const {result,version}=await api('material_ramp.preview',args)
    if(!modal.open||!sameProject())return
    for(const [data,key] of [[result.before,'Material before'],[result.after,'Material after']]){
      const fig=el('figure'), im=el('img')
      fig.style.margin='0';im.src='data:image/png;base64,'+data;im.alt=t(key)+' · 1×';im.width=asset.width
      im.style.cssText='display:block;background:#455047;image-rendering:pixelated'
      fig.append(el('figcaption',key),im);pictures.append(fig)
    }
    const stats=result.metrics
    status.textContent=t('Changed by tone: {shadow} / {mid} / {light}. Protected pixels skipped: {protected}.',{
      shadow:stats.tones[0].changed,mid:stats.tones[1].changed,light:stats.tones[2].changed,protected:stats.protectedPixels})
    approved={...args,recipe:result.recipe,expectedVersion:version,fingerprint:result.fingerprint}
    apply.disabled=!stats.changedPixels;download.disabled=false
  }))
  const apply=button('Save tones as editable copy',()=>run(async()=>{
    if(!approved)return
    try{await change('material_ramp.apply',approved,true);modal.close()}
    catch(error){reset();throw error}
  }))
  const download=button('Download tone recipe JSON',()=>{
    if(!approved)return
    const a=el('a'), url=URL.createObjectURL(new Blob([JSON.stringify(approved.recipe,null,2)+'\n'],{type:'application/json'}))
    a.href=url;a.download='material-tones.recipe.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)
  })
  upload.addEventListener('change',()=>void run(async()=>{
    const file=upload.files?.[0];upload.value=''
    if(!file)return
    if(file.size>8192)throw Error('Invalid tone recipe JSON')
    let parsed
    try { parsed=JSON.parse(await file.text()) } catch {throw Error('Invalid tone recipe JSON')}
    if(!parsed||Array.isArray(parsed)||Object.keys(parsed).sort().join(',')!=='format,name,tones,version'||
      parsed.format!==format||parsed.version!==1||typeof parsed.name!=='string'||!parsed.name.trim()||parsed.name.length>64||
      !Array.isArray(parsed.tones)||parsed.tones.length!==3||!parsed.tones.every(ink))throw Error('Invalid tone recipe JSON')
    const values=parsed.tones.map(v=>v.toLowerCase())
    if(style.locked&&!values.every(v=>style.palette.some(p=>p.toLowerCase()===v)))throw Error('Recipe colors are not in the locked palette.')
    reset()
    name.value=parsed.name
    targets.forEach((n,i)=>{n.value=values[i]})
    sources.forEach(n=>{n.value=''})
    activate(0)
    markSwatches()
    status.textContent=t('Recipe loaded. Set the three current colors for this asset.')
  }))
  apply.disabled=true;download.disabled=true;apply.className='primary'
  fields.addEventListener('input',e=>{if(e.target!==upload)reset()})
  fields.addEventListener('change',e=>{if(e.target!==upload)reset()})
  fields.append(title,uploadLabel,chooser,slots)
  actions.append(compare,download,apply,button('Close',()=>modal.close()))
  work.append(fields,actions,status,pictures)
  modal.append(el('h2','Material tones'),el('p','Map shadow, midtone and highlight together in the selected area. Saved protections are skipped. The recipe carries colors, not the canvas selection.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();void run(loadSwatches)
}
