import {t as translate} from './i18n.js'

export function eligibleMaterialChoices(summary,previous){
  const supported=new Set(summary?.supportedMaterials??[])
  const available=(summary?.materials??[]).filter(v=>supported.has(v.material)&&v.eligible===true).map(v=>v.material)
  return (previous?available.filter(v=>previous.includes(v)):available).slice(0,6)
}
export function materialMethodEligibility(summary,method){
  return method==='local-prototypes'?summary?.prototypeEligibility??null:method==='appearance-v2'?summary??null:null
}
export function parseReviewedSwatches(text,supported){
 const rows=text.trim().split(/\n+/).map(line=>{
  const [material,...colors]=line.trim().split(/[\s,]+/)
  if(!supported.includes(material)||!colors.length||colors.length>64||colors.some(c=>!/^#[0-9a-f]{6}$/i.test(c)))throw Error('Use material names followed by exact HEX colors.')
  return {material,colors}
 })
 if(rows.length<2||rows.length>6||new Set(rows.map(r=>r.material)).size!==rows.length)throw Error('Choose two to six distinct material rows.')
 return rows
}
export function materialPreviewArgs({assetId,layerId,eligibility,selected,optIn,method='appearance-v2',swatches}){
  if(method==='reviewed-swatches'){
   if(!optIn||!Number.isInteger(eligibility?.reviewedVersion))throw Error('Opt in and refresh first.')
   const rows=parseReviewedSwatches(swatches,eligibility.supportedMaterials)
   return {assetId,layerId,method,materials:rows.map(r=>r.material),swatches:rows,expectedVersion:eligibility.reviewedVersion}
  }
  if(!['appearance-v2','local-prototypes'].includes(method)||eligibility?.method&&eligibility.method!==method)throw Error('Refresh the material examples first.')
  if(!optIn)throw Error('Opt in to reviewed example matching first.')
  const choices=eligibleMaterialChoices(eligibility,selected)
  if(choices.length<2||choices.length>6||new Set(selected).size!==selected.length||choices.length!==selected.length)
    throw Error('Choose two to six eligible materials.')
  if(!Number.isInteger(eligibility.reviewedVersion))throw Error('Refresh the material examples first.')
  return {assetId,layerId,method,materials:choices,expectedVersion:eligibility.reviewedVersion}
}
export function openReferenceMaterial({asset,layer,api,change,sameTarget,teach,manual,t=translate}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.addEventListener('click',fn);return n}
  const row=(...items)=>{const n=el('div');n.className='row';n.style.cssText='gap:8px;flex-wrap:wrap;margin:8px 0';n.append(...items);return n}
  const title='Suggest material layers',modal=el('dialog'),work=el('section'),status=el('p'),choices=el('div'),eligibilityLabel=el('p')
  modal.setAttribute('aria-label',t(title))
  modal.style.cssText='width:min(660px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
  status.setAttribute('role','status');status.style.overflowWrap='anywhere'
  eligibilityLabel.setAttribute('aria-live','polite')
  choices.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px'
  const more=el('details'),needs=el('ul');more.append(el('summary','Materials needing independent examples'),needs)
  const opt=el('input'),optLabel=el('label','Use reviewed independent material examples.')
  opt.type='checkbox';optLabel.className='toggle';optLabel.prepend(opt)
  const method=el('select'),methodLabel=el('label','Material suggestion method'),methodWarning=el('p')
  methodLabel.className='control';methodLabel.append(method);method.style.minHeight='44px'
  method.append(new Option(t('Reviewed appearance v2'),'appearance-v2'),new Option(t('Experimental local prototypes'),'local-prototypes'),new Option(t('Reviewed source colors'),'reviewed-swatches'))
  methodWarning.textContent=t('Local prototypes are experimental and unproven on independent references. They can incorrectly label similar-looking materials; review every pixel.')
  methodWarning.hidden=true
  const swatchBox=el('textarea'),swatchLabel=el('label','Reviewed source colors (one material per line)')
  swatchBox.rows=5;swatchBox.style.cssText='width:100%;box-sizing:border-box'
  swatchBox.placeholder='leaves #374a39 #516447 #6f8152\nbark #3f2b25 #805237 #a67346'
  swatchLabel.className='control';swatchLabel.append(swatchBox);swatchLabel.hidden=true
  swatchBox.addEventListener('input',()=>{invalidate();syncChoices()})

  let allSupport=null,eligibility=null,selected=[],review=null,busy=false,sequence=0
  const current=()=>modal.open&&sameTarget()
  const reviewBox=el('section'),groups=el('ul'),metrics=el('p'),remainder=el('p')
  const sheetDetails=el('details'),sheetScroll=el('div'),sheet=el('img'),cellScroll=el('div'),canvas=el('canvas')
  sheetDetails.append(el('summary','Full material contact sheet'))
  for(const scroller of [sheetScroll,cellScroll])scroller.style.cssText='max-width:100%;max-height:340px;overflow:auto;background:#45414c'
  sheet.style.cssText='display:block;max-width:none;image-rendering:pixelated'
  sheet.alt=t('Source, unknown remainder and proposed material layers')
  sheetScroll.append(sheet);sheetDetails.append(sheetScroll)
  canvas.style.cssText='display:block;max-width:none;image-rendering:pixelated'
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',t('Selected material layer preview'))
  cellScroll.append(canvas)
  const cell=el('select'),zoom=el('select'),cellLabel=el('label','Inspect preview layer'),zoomLabel=el('label','Preview zoom')
  for(const [label,select] of [[cellLabel,cell],[zoomLabel,zoom]]){
    label.className='control';label.append(select);select.style.cssText='max-width:100%;min-height:44px'
  }
  for(const factor of [1,2,4])zoom.append(new Option(factor+'×',factor))
  zoom.value='2'
  let layout=null
  function drawCell(){
    if(!layout||!sheet.naturalWidth)return
    const c=layout.cells[Number(cell.value)]
    if(!c)return
    canvas.width=c.width;canvas.height=c.height
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false
    ctx.drawImage(sheet,c.x,c.y,c.width,c.height,0,0,c.width,c.height)
    canvas.style.width=c.width*Number(zoom.value)+'px';canvas.style.height=c.height*Number(zoom.value)+'px'
    sheet.style.width=sheet.naturalWidth*Number(zoom.value)+'px'
    canvas.setAttribute('aria-label',t('Selected material layer preview')+': '+c.name)
  }
  cell.addEventListener('change',drawCell);zoom.addEventListener('change',drawCell)
  const approve=el('input'),approveLabel=el('label','I reviewed these material suggestions and want one editable copy.')
  approve.type='checkbox';approveLabel.className='toggle';approveLabel.prepend(approve)
  function invalidate(){
    sequence++;review=null;layout=null;reviewBox.hidden=true;sheet.removeAttribute('src')
    groups.replaceChildren();metrics.textContent=remainder.textContent='';approve.checked=false;apply.disabled=true
    status.textContent=''
  }
  function syncChoices(){
    if(method.value==='reviewed-swatches'){
     opt.disabled=!allSupport;preview.disabled=!opt.checked||!allSupport||!swatchBox.value.trim()
     return
    }
    const enough=!!eligibility&&(eligibility.eligibleMaterials?.length??0)>=2
    opt.disabled=!enough
    for(const input of choices.querySelectorAll('input'))input.disabled=input.dataset.eligible!=='true'||!opt.checked||(!input.checked&&selected.length>=6)
    preview.disabled=!(opt.checked&&selected.length>=2&&selected.length<=6&&enough)
  }
  function renderChoices(){
    choices.replaceChildren();needs.replaceChildren()
    for(const info of eligibility.materials){
      if(!info.eligible){
        const item=el('li');item.textContent=t('{material} · {count} independent sources',{material:t(info.material),count:info.independentOrigins});needs.append(item);continue
      }
      const input=el('input'),label=el('label')
      label.className='toggle';label.style.cssText='min-height:44px;display:flex;align-items:center;gap:8px;overflow-wrap:anywhere'
      input.type='checkbox';input.checked=selected.includes(info.material);input.dataset.eligible=String(info.eligible)
      const display=el('span')
      display.textContent=t('{material} · {count} independent sources',{material:t(info.material),count:info.independentOrigins})
      display.append(' · '+t(info.eligible?'Eligible':'Needs more independent examples'))
      input.setAttribute('aria-label',t(info.material))
      label.append(input,display);choices.append(label)
      input.addEventListener('change',()=>{
        selected=input.checked?[...selected,info.material]:selected.filter(v=>v!==info.material)
        invalidate();syncChoices()
      })
    }
    more.hidden=!needs.children.length;syncChoices()
  }
  async function run(fn){
    if(busy||!current())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=t(e?.message??String(e));status.scrollIntoView({block:'nearest'})}}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const refresh=button('Refresh example eligibility',()=>run(load))
  async function load(){
    invalidate();allSupport=null;eligibility=null;selected=[];opt.checked=false;choices.replaceChildren();needs.replaceChildren();more.hidden=true;syncChoices()
    const token=sequence,{result,version}=await api('reference_material.eligibility',{assetId:asset.id,layerId:layer.id})
    if(!current()||token!==sequence)return
    allSupport={...result,reviewedVersion:result.reviewedVersion??version}
    selectMethod()
  }
  function selectMethod(){
    invalidate();opt.checked=false;selected=[];methodWarning.hidden=method.value!=='local-prototypes'
    const explicit=method.value==='reviewed-swatches'
    swatchLabel.hidden=!explicit;choices.hidden=explicit
    optLabel.lastChild.textContent=t(explicit?'Use these reviewed source colors.':'Use reviewed independent material examples.')
    if(explicit){
     eligibility=allSupport;more.hidden=true;eligibilityLabel.textContent=''
     methodWarning.hidden=false;methodWarning.textContent=t('Enter exact source colors you reviewed. Declare shared colors in every plausible material; shared and unknown colors remain unassigned.')
     status.textContent=t('No semantic recognition: review the proposed layers before saving.')
     syncChoices();return
    }
    methodWarning.textContent=t('Local prototypes are experimental and unproven on independent references. They can incorrectly label similar-looking materials; review every pixel.')
    eligibility=materialMethodEligibility(allSupport,method.value)
    if(!eligibility){choices.replaceChildren();needs.replaceChildren();more.hidden=true;eligibilityLabel.textContent='';syncChoices();return}
    selected=eligibleMaterialChoices(eligibility)
    renderChoices()
    const count=eligibility.eligibleMaterials?.length??0
    eligibilityLabel.textContent=t('{count} eligible materials · {examples} eligible examples · {negative} counterexamples.',{
      count,examples:eligibility.eligibleExamples,negative:eligibility.negativeExamples??0})
    if(method.value==='local-prototypes')eligibilityLabel.append(' '+t('{count} eligible local prototypes.',{count:eligibility.eligiblePrototypes??0}))
    if(count<2)status.textContent=t('At least two different materials need two independent reviewed examples each. Review examples from different source sprites, or use manual part selection.')
    else status.textContent=t('Eligibility is not proof of material identity. Opt in and preview before saving.')
  }
  method.addEventListener('change',selectMethod)
  opt.addEventListener('change',()=>{invalidate();syncChoices()})
  const preview=button('Preview suggested material layers',()=>run(async()=>{
    invalidate()
    const token=sequence,args=materialPreviewArgs({assetId:asset.id,layerId:layer.id,eligibility,selected,optIn:opt.checked,method:method.value,swatches:swatchBox.value})
    const {result,version}=await api('reference_material.preview',args)
    if(!current()||token!==sequence)return
    if(result.eligibility){eligibility={...result.eligibility,reviewedVersion:result.reviewedVersion??version}}
    sheet.src='data:image/png;base64,'+result.data
    await sheet.decode()
    if(!current()||token!==sequence)return
    layout=result.layout
    cell.replaceChildren()
    for(const [i,v] of layout.cells.entries())cell.append(new Option(t(v.name),i))
    const preferred=layout.cells.findIndex(v=>v.kind==='residual')
    cell.value=preferred>=0?preferred:0;drawCell()
    for(const group of result.groups??[]){
      const item=el('li')
      item.textContent=method.value==='reviewed-swatches'?t('{material} · {pixels} pixels', {material:t(group.material),pixels:group.pixels}):t('{material} · {pixels} pixels · {examples} reviewed examples',{
        material:t(group.material),pixels:group.pixels,examples:group.samples?.length??0})
      const keep=button('Exclude this material',()=>{
        selected=selected.filter(v=>v!==group.material);invalidate();renderChoices()
        status.textContent=t('Material choice changed. Preview again before saving.')
      })
      if(method.value!=='reviewed-swatches')item.append(' ',keep);groups.append(item)
    }
    const c=result.counts??{}
    remainder.textContent=t('Unknown or unassigned pixels: {count}. They remain unchanged in the copy.',{count:c.residualPixels??0})
    metrics.textContent=t('Protected: {protected} · unsafe: {unsafe} · uncertain: {uncertain} · shared: {shared} · small: {small} · excluded: {excluded}',{
      protected:c.protectedPixels??0,unsafe:c.unsafePixels??0,uncertain:c.abstainedUncertainPixels??0,
      shared:c.abstainedSharedPixels??0,small:c.abstainedSmallPixels??0,excluded:c.excludedMaterialsPixels??0})
    reviewBox.hidden=false
    if(result.status==='ready'&&result.canApply===true){
      review={...args,expectedVersion:result.reviewedVersion??version,fingerprint:result.fingerprint,approved:true}
      approve.disabled=false
      status.textContent=t(method.value==='reviewed-swatches'?'No semantic recognition: review the proposed layers before saving.':'Review each suggested layer. These are appearance matches, not confirmed material identities.')
    }else{
      approve.disabled=true
      const reasons={'insufficient-examples':'Teach more independent reviewed examples.', 'fewer-than-two-materials':'Fewer than two supported material layers were suggested.', 'no-unassigned-remainder':'No unknown source pixels would remain; review manually.', 'layer-limit':'The editable copy would exceed the layer limit.'}
      status.textContent=t('No safe multi-material separation can be saved from this proposal.')+' '+t(reasons[result.reason]??'Choose more independent examples or use manual part selection.')
    }
  }))
  approve.addEventListener('change',()=>{apply.disabled=!review||!approve.checked})
  const apply=button('Save reviewed material copy',()=>run(async()=>{
    if(!review||!approve.checked)return
    await change('reference_material.apply',review,true);modal.close()
  }))
  apply.className='primary';apply.disabled=preview.disabled=true
  const teachButton=button('Review or add material examples',()=>{if(!busy&&current()){modal.close();teach()}})
  const manualButton=button('Use manual captured selections instead',()=>{if(!busy&&current()){modal.close();manual()}})
  reviewBox.append(el('h3','Review proposed layers'),row(cellLabel,zoomLabel),cellScroll,sheetDetails,groups,remainder,metrics,approveLabel,apply)
  reviewBox.hidden=true
  work.append(methodLabel,methodWarning,eligibilityLabel,refresh,optLabel,swatchLabel,choices,more,preview,status,reviewBox)
  modal.append(el('h2',title),el('p',asset.name),
    el('p','This local tool compares visible pixel appearance with examples you previously reviewed. It does not recognize materials or objects with semantic certainty. The original artwork never changes.'),
    work,row(teachButton,manualButton,button('Close',()=>modal.close())))
  modal.addEventListener('close',()=>{sequence++;modal.remove()},{once:true})
  document.body.append(modal);modal.showModal();run(load)
}
