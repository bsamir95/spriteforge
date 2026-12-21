import { t as translate } from './i18n.js'

const roles=['Shadow','Midtone','Highlight','Low midtone']
const format='spriteforge-material-ramp'
const ink=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)
export function openMaterialRamp({asset,layer,style,api,change,sameProject,t=translate}) {
  const el=(tag,key)=>{const node=document.createElement(tag);if(key)node.textContent=t(key);return node}
  const modal=el('dialog'), work=el('div'), fields=el('div'), slots=el('div'), actions=el('div'), pictures=el('div'), status=el('p')
  modal.setAttribute('aria-label',t('Material tones'))
  modal.style.cssText='width:min(630px,94vw);max-height:86vh;overflow:auto;padding:16px'
  actions.className='row';actions.style.cssText='gap:8px;flex-wrap:wrap;margin-top:12px'
  slots.style.cssText='display:grid;grid-template-columns: minmax(64px,1fr) repeat(2,minmax(0,1fr));gap:8px;align-items:center'
  pictures.style.cssText='display:flex;gap:16px;flex-wrap:wrap;margin-top:10px'
  status.setAttribute('role','status')
  const edgeWarning=el('p')
  edgeWarning.setAttribute('role','status')
  edgeWarning.style.cssText='padding:10px;border:1px solid currentColor;border-inline-start:4px solid #d09241;border-radius:4px'
  edgeWarning.hidden=true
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
    n.style.cssText='min-width:0;width:100%;max-width:100%;box-sizing:border-box'
    return n
  }
  const name=input('Tone recipe name',t('Wood tones'));name.maxLength=64;name.required=true
  const title=el('label','Tone recipe name');title.className='control';title.append(name)
  const upload=el('input');upload.type='file';upload.accept='.json,application/json';upload.setAttribute('aria-label',t('Load tone recipe JSON'))
  const uploadLabel=el('label','Load tone recipe JSON');uploadLabel.className='control';uploadLabel.append(upload)
  const toneSource=el('select')
  toneSource.setAttribute('aria-label',t('New tones from'))
  toneSource.append(new Option(t('Manual recipe'),'manual'),new Option(t('Project material'),'project'))
  const sourceLabel=el('label','New tones from');sourceLabel.className='control';sourceLabel.append(toneSource)
  const material=el('select')
  material.setAttribute('aria-label',t('Profile material'))
  material.required=true
  material.append(new Option(t('Choose a project material'),''))
  for(const [key,ramp] of Object.entries(style.materials??{}).sort(([a],[b])=>a.localeCompare(b)))
    if(Array.isArray(ramp)&&ramp.length===4&&ramp.every(ink))material.append(new Option(t(key[0].toUpperCase()+key.slice(1)),key))
  const materialLabel=el('label','Profile material');materialLabel.className='control';materialLabel.append(material)
  const four=el('input');four.type='checkbox'
  const fourLabel=el('label','Map all four project tones');fourLabel.className='toggle';fourLabel.prepend(four)
  const fourNote=el('p','Pick four distinct current colors from darkest to lightest. Each maps to its matching project tone. Recipe download is available in three-tone mode only.')
  const fourMode=()=>toneSource.value==='project'&&four.checked
  const order=()=>fourMode()?[0,3,1,2]:[0,1,2]
  const profileNote=el('p','Pick the three current tones yourself. From the project ramp, this tool uses tones 1, 3 and 4.')
  const emptyNote=el('p','No project ramps are saved. Open Palette options → Project material ramps to create one.')
  const previews=[]
  const sources=[],targets=[]
  slots.append(el('strong','Tone'),el('strong','Current color'),el('strong','New color'))
  for(const [i,role] of roles.entries()){
    const caption=el('span',role)
    const src=colorInput(['Current shadow color','Current midtone color','Current highlight color','Current low midtone color'][i],i,false)
    const dst=i<3?colorInput(['New shadow color','New midtone color','New highlight color'][i],i,true):null
    const target=el('div'), resolved=el('span')
    target.style.minWidth='0'
    resolved.style.cssText='font-family:monospace;overflow-wrap:anywhere'
    if(dst){targets.push(dst);target.append(dst)}
    previews.push(resolved);sources.push(src);target.append(resolved)
    const row=[caption,src,target]
    if(i===3){for(const n of row)n.hidden=true;slots.children[6].before(...row)}else slots.append(...row)
  }
  let approved,approvedRecipe,busy=false,activeSource=0,swatches=[]
  const chooser=el('section'), pickerRole=el('div'), pickerColors=el('div'), pickerSummary=el('p')
  chooser.setAttribute('aria-label',t('Colors in selection'))
  chooser.style.cssText='margin:12px 0;padding:10px;border:1px solid var(--line,#505555);border-radius:8px'
  pickerRole.className='row';pickerRole.style.cssText='gap:6px;flex-wrap:wrap'
  pickerColors.style.cssText='display:flex;gap:6px;flex-wrap:wrap;margin-top:8px;max-height:170px;overflow:auto'
  pickerSummary.setAttribute('role','status')
  const button=(key,fn)=>{const node=el('button',key);node.type='button';node.addEventListener('click',fn);return node}
  const reset=()=>{
    approved=null;approvedRecipe=null;apply.disabled=true;download.disabled=true;status.textContent='';pictures.replaceChildren();edgeWarning.hidden=true;edgeWarning.textContent=''
    previews.forEach(n=>{n.textContent='—'})
  }
  const showMode=()=>{
    const project=toneSource.value==='project'
    const hasRamps=material.options.length>1
    for(const n of [materialLabel,profileNote])n.hidden=!project||!hasRamps
    emptyNote.hidden=!project||hasRamps
    compare.disabled=project&&!hasRamps
    for(const n of [title,uploadLabel,...targets])n.hidden=project
    for(const n of previews)n.hidden=!project
    fourLabel.hidden=!project||!hasRamps
    fourNote.hidden=!fourMode()||!hasRamps
    profileNote.hidden=profileNote.hidden||fourMode()
    for(const n of Array.from(slots.children).slice(6,9))n.hidden=!fourMode()
    roleButtons[3].hidden=!fourMode()
    if(!fourMode()&&activeSource===3)activate(0)
    markSwatches()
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
  pickerRole.append(roleButtons[0],roleButtons[3],roleButtons[1],roleButtons[2])
  const renderPicker=()=>{
    pickerColors.replaceChildren()
    for(const {color,pixels,protectedPixels} of swatches){
      const b=button('',()=>{
        const picked=activeSource
        sources[picked].value=color
        reset()
        const indices=order()
        const next=indices.slice(indices.indexOf(picked)+1).concat(indices).find(i=>!sources[i].value)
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
    const picked=new Set(order().map(i=>sources[i].value.toLowerCase()))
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
    const project=toneSource.value==='project'
    const activeIndices=order()
    const activeSources=activeIndices.map(i=>sources[i])
    if(![...activeSources,...(project?[material]:[name,...targets])].every(c=>c.reportValidity()))return
    const toneOptions=project?{projectMaterial:material.value}:
      {recipe:{format,version:1,name:name.value.trim(),tones:targets.map(n=>n.value.toLowerCase())}}
    const args={assetId:asset.id,layerId:layer.id,sourceColors:activeSources.map(n=>n.value.toLowerCase()),...toneOptions}
    const {result,version}=await api('material_ramp.preview',args)
    if(!modal.open||!sameProject())return
    for(const [data,key] of [[result.before,'Material before'],[result.after,'Material after']]){
      const fig=el('figure'), im=el('img')
      fig.style.margin='0';im.src='data:image/png;base64,'+data;im.alt=t(key)+' · 1×';im.width=asset.width
      im.style.cssText='display:block;background:#455047;image-rendering:pixelated'
      fig.append(el('figcaption',key),im);pictures.append(fig)
    }
    const merged=result.mergedEdges
    if(merged?.count){
      edgeWarning.hidden=false
      edgeWarning.append(el('strong','Some color boundaries disappear.'),' ')
      edgeWarning.append(t('{count} neighboring pixel edges become the same color. Review the before and after images before saving.',{count:merged.count}))
      const first=merged.samples?.[0]
      if(first)edgeWarning.append(' '+t('Example edge: ({a}) to ({b}).',{a:first.a.join(', '),b:first.b.join(', ')}))
    }
    const stats=result.metrics
    if(project)result.recipe.tones.forEach((value,i)=>{previews[activeIndices[i]].textContent=value})
    status.textContent=fourMode()?t('Pixels changed by project tone (1–4): {counts}. Protected pixels skipped: {protected}.',{counts:stats.tones.map(t=>t.changed).join(' / '),protected:stats.protectedPixels}):t('Changed by tone: {shadow} / {mid} / {light}. Protected pixels skipped: {protected}.',{
      shadow:stats.tones[0].changed,mid:stats.tones[1].changed,light:stats.tones[2].changed,protected:stats.protectedPixels})
    approved={...args,expectedVersion:version,fingerprint:result.fingerprint}
    approvedRecipe=result.recipe
    apply.disabled=!stats.changedPixels;download.disabled=fourMode()
  }))
  const apply=button('Save tones as editable copy',()=>run(async()=>{
    if(!approved)return
    try{await change('material_ramp.apply',approved,true);modal.close()}
    catch(error){reset();throw error}
  }))
  const download=button('Download tone recipe JSON',()=>{
    if(!approved)return
    const a=el('a'), url=URL.createObjectURL(new Blob([JSON.stringify(approvedRecipe,null,2)+'\n'],{type:'application/json'}))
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
  toneSource.addEventListener('change',showMode)
  four.addEventListener('change',showMode)
  showMode()
  fields.append(sourceLabel,materialLabel,fourLabel,fourNote,profileNote,emptyNote,title,uploadLabel,chooser,slots)
  actions.append(compare,download,apply,button('Close',()=>modal.close()))
  work.append(fields,actions,status,edgeWarning,pictures)
  modal.append(el('h2','Material tones'),el('p','Map shadow, midtone and highlight together in the selected area. Saved protections are skipped. The recipe carries colors, not the canvas selection.'),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();void run(loadSwatches)
}
