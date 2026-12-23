import { t as translate } from './i18n.js'

const materialTitles={wood:'Wood',stone:'Stone',metal:'Metal',glass:'Glass',water:'Water',fabric:'Fabric',
  foliage:'Foliage',leather:'Leather',ceramic:'Ceramic','roof-tile':'Roof tile',paper:'Paper',liquid:'Liquid'}
const evidenceTitles={'confirmed-examples':'{material} (resembles reviewed examples)',
  'layer-name':'{material} (from layer name)','generator-material':'{material} (from generator)'}

export function describeMaterial(r,t=translate){
  const type=Object.hasOwn(materialTitles,r.material)?materialTitles[r.material]:null
  if(!type)return t('Unknown material')
  return t(evidenceTitles[r.evidence]??'{material}',{material:t(type)})
}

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
  let overview, chosen, packet, busy=false
  const base=()=>({assetId:asset.id,layerId:layer.id,mode:grouping.node.value,useExamples:prior.checked})
  const render=(data,active=false)=>{
    picture.alt=t(active?'Chosen area overlay':'Proposed areas overlay')
    picture.src='data:image/png;base64,'+data
    picture.style.display='block'
  }
  const message=r=>describeMaterial(r,t)
  const button=(title,fn)=>{
    const node=el('button',t(title)); node.type='button'; node.addEventListener('click',fn); return node
  }
  const selectNone=()=>{
    chosen=null; accept.disabled=true; info.textContent=''
  }
  const reset=()=>{
    overview=null; selectNone(); resetVision(); resetMulti(); status.textContent=''; picture.style.display='none'
    choices.node.replaceChildren(new Option(t('Choose an area'),''))
    choices.node.disabled=true
  }
  const safe=async(fn,feedback=status)=>{
    if(busy||!sameProject()) return
    busy=true; work.inert=true; modal.setAttribute('aria-busy','true')
    try{await fn()}
    catch(error){if(modal.open)feedback.textContent=t(error?.message??String(error))}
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
    if(item.suggestionBlocked==='protected-boundary')info.append(' '+t('This area crosses protection. Refine the boundary before choosing a material.'))
    if(item.samples?.length){
      const names=item.samples.map(sample=>assets.find(a=>a.id===sample.assetId)?.name).filter(Boolean)
      if(names.length) info.append(' '+t('Compared with: {names}',{names:names.join(', ')}))
    }
    chosen={...request,fingerprint:r.result.fingerprint}
    accept.disabled=false
  }))
  const vision=el('details'), visionBody=el('div'), visionStatus=el('p'), reviewItems=el('ul')
  const sheet=el('img'), reviewImage=el('img'), paste=el('textarea'), prompt=el('textarea')
  const reviewResult=el('section'), reviewBody=el('div')
  const embed=(img,description)=> {
    img.alt=t(description)
    img.style.cssText='display:block;width:min(100%,450px);height:auto;image-rendering:pixelated;background:#4a464c'
    img.hidden=true
    // The explicit display rule above would override the HTML hidden rendering default.
    img.style.display='none'
  }
  embed(sheet,'Numbered vision packet')
  embed(reviewImage,'Model suggestions overlay')
  reviewResult.setAttribute('aria-label',t('Suggestions to check'))
  reviewResult.style.cssText='padding:12px;border:1px solid #57525f;border-radius:8px;margin:8px 0'
  reviewBody.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(145px,100%),1fr));gap:12px;align-items:start'
  reviewImage.style.width='100%'
  reviewItems.style.cssText='padding-inline-start:1.45em;margin:0;max-height:240px;overflow:auto;font-size:.9em'
  reviewBody.append(reviewImage,reviewItems)
  reviewResult.append(el('h3',t('Suggestions to check')),reviewBody)
  visionStatus.setAttribute('role','status')
  const labelInput=(title,node)=>{
    node.setAttribute('aria-label',t(title))
    const wrap=el('label',t(title)); wrap.className='control'; wrap.append(node)
    return wrap
  }
  paste.rows=5; paste.maxLength=8192; paste.spellcheck=false
  prompt.rows=4; prompt.readOnly=true
  const promptWrap=labelInput('Instructions to give a vision model',prompt)
  const pasteWrap=labelInput('Paste model response (JSON)',paste)
  const download=el('a',t('Download packet PNG'))
  download.download='reference-analysis-packet.png'
  const hide=(node,hidden)=> {
    node.hidden=hidden
    node.style.display=hidden?'none':''
  }
  const clearReview=()=>{
    reviewImage.removeAttribute('src'); hide(reviewImage,true); hide(reviewResult,true);reviewItems.replaceChildren()
  }
  const resetVision=()=>{
    packet=null
    clearReview()
    visionStatus.textContent='';paste.value='';prompt.value=''
    sheet.removeAttribute('src');download.removeAttribute('href')
    for(const node of [sheet,download,promptWrap,pasteWrap,review])hide(node,true)
  }
  const makePacket=button('Create vision packet',()=>safe(async()=>{
    resetVision()
    const args=base()
    const {result,version}=await api('material_regions.analysis_packet',args)
    if(!modal.open||!sameProject())return
    packet={args,result,version}
    sheet.src='data:image/png;base64,'+result.data
    download.href=sheet.src
    prompt.value= [
      t('Identify the visible material in each highlighted region of the attached image. Tile 00 is the original. Use unknown for mixed or unclear areas.'),
      t('Use only the numbered regions and allowed materials. Return only a JSON object in this format:'),
      JSON.stringify({fingerprint:result.fingerprint,labels:[{number:1,material:'unknown'}]}),
      t('Allowed materials: {names}',{names:result.allowedMaterials.join(', ')}),
      t('Region numbers: {numbers}',{numbers:result.regions.map(r=>r.number).join(', ')}),
    ].join('\n')
    for(const node of [sheet,download,promptWrap,pasteWrap,review])hide(node,false)
  },visionStatus))
  const review=button('Review model suggestions',()=>safe(async()=>{
    clearReview()
    visionStatus.textContent=''
    if(!packet)return
    let response
    try { response=JSON.parse(paste.value) }
    catch { throw Error('Paste a valid JSON response from the model') }
    if(!response||typeof response!=='object'||Array.isArray(response)||!Array.isArray(response.labels))
      throw Error('Paste a valid JSON response from the model')
    if(response.fingerprint!==packet.result.fingerprint)
      throw Error('This response is for a different vision packet')
    const {result}=await api('material_regions.review_labels',{
      ...packet.args,labels:response.labels,fingerprint:packet.result.fingerprint,expectedVersion:packet.version,
    })
    if(!modal.open||!sameProject())return
    reviewImage.src='data:image/png;base64,'+result.data
    hide(reviewImage,false);hide(reviewResult,false)
    for(const r of result.regions){
      const material=Object.hasOwn(materialTitles,r.material)?materialTitles[r.material]:'Unknown material'
      reviewItems.append(el('li',t('Area {number}: {material} ({count} px)',{
        number:r.number,material:t(material??'Unknown material'),count:r.pixels,
      })+(r.component?' · '+r.component:'')))
    }
    visionStatus.textContent=t('{assigned} suggestions; {unknown} unknown. No artwork changed.',{
      assigned:result.assigned,unknown:result.regions.length-result.assigned,
    })
  },visionStatus))
  paste.addEventListener('input',()=>{clearReview();visionStatus.textContent=''})
  visionBody.append(el('p',t('Create a numbered image for a vision model you choose. SpriteForge does not send anything. Paste its reply to preview suggestions, not to edit artwork.')),
    makePacket,sheet,download,promptWrap,pasteWrap,review,visionStatus,reviewResult)
  vision.append(el('summary',t('Optional vision review')),visionBody)
  resetVision()
  grouping.node.addEventListener('change',reset)
  prior.addEventListener('change',reset)
  const expand=el('details'), expandStatus=el('p'), expanded=el('img'), swatches=el('input'), limit=el('input')
  expandStatus.setAttribute('role','status')
  swatches.type='text';swatches.placeholder='#371712, #4f2c1c';swatches.maxLength=160
  swatches.autocapitalize='off';swatches.spellcheck=false
  limit.type='number';limit.min=1;limit.max=4096;limit.step=1;limit.value=512
  embed(expanded,'Selection expansion preview')
  let reviewedExpansion
  const clearExpansion=()=>{
    reviewedExpansion=null;applyExpansion.disabled=true;hide(expanded,true);expanded.removeAttribute('src')
    expandStatus.textContent=''
  }
  const previewExpansion=button('Preview expansion',()=>safe(async()=>{
    clearExpansion()
    const colors=swatches.value.trim().split(/[\s,]+/)
    if(colors.length>16||!colors.every(c=>/^#[\da-f]{6}$/i.test(c)))
      throw Error('Enter 1–16 reviewed colors as six-digit hex codes.')
    if(!limit.reportValidity()||!Number.isInteger(limit.valueAsNumber))return
    const args={assetId:asset.id,layerId:layer.id,swatches:colors,maxAddedPixels:limit.valueAsNumber}
    const {result,version}=await api('material_regions.expand_preview',args)
    if(!modal.open||!sameProject())return
    expanded.src='data:image/png;base64,'+result.data
    hide(expanded,false)
    expandStatus.textContent=result.exceedsLimit?t('Over the limit. Nothing will be selected.'):
      t('{before} selected; {added} to add.',{before:result.selectedBefore,added:result.addedPixels})
    if(!result.exceedsLimit&&result.addedPixels){
      reviewedExpansion={...args,fingerprint:result.fingerprint,expectedVersion:version}
      applyExpansion.disabled=false
    }
  },expandStatus))
  const applyExpansion=button('Apply selection expansion',()=>safe(async()=>{
    if(!reviewedExpansion)return
    try{await change('material_regions.expand_select',reviewedExpansion);modal.close()}
    catch(error){clearExpansion();throw error}
  },expandStatus))
  applyExpansion.disabled=true
  swatches.addEventListener('input',clearExpansion);limit.addEventListener('input',clearExpansion)
  expand.append(el('summary',t('Expand reviewed selection')),
    el('p',t('Use checked colors to add touching visible pixels. Teal is selected; gold is new. No artwork changes.')),
    labelInput('Reviewed colors',swatches),labelInput('Maximum pixels to add',limit),
    previewExpansion,applyExpansion,expandStatus,expanded)
  // Review disjoint named groups without changing pixels or creating a copy
  // until the complete layer proposal has been approved.
  const multi=el('details'),multiRows=el('div'),multiInfo=el('p'),multiImage=el('img'),multiLegend=el('ol')
  multiInfo.setAttribute('role','status')
  embed(multiImage,'Proposed separate layers')
  const multiScroll=el('div');multiScroll.style.cssText='max-width:100%;max-height:360px;overflow:auto';multiScroll.append(multiImage)
  const multiZoom=select('Preview zoom',[['1','1×'],['2','2×']]);multiZoom.node.value='1'
  let multiParts=[],multiReview,multiWidth=0
  multiZoom.node.addEventListener('change',()=>{if(multiWidth)multiImage.style.width=multiWidth*Number(multiZoom.node.value)+'px'})
  multiImage.style.maxWidth='none'
  const invalidateMulti=()=>{
    multiReview=null;saveMulti.disabled=true;hide(multiImage,true);multiImage.removeAttribute('src');multiLegend.replaceChildren();multiInfo.textContent=''
  }
  const createPart=()=>({name:'',regionIds:[]})
  function drawParts(){
    multiRows.replaceChildren()
    multiParts.forEach((part,index)=>{
      const row=el('section');row.style.cssText='border:1px solid #57525f;padding:8px;margin:8px 0;border-radius:6px'
      const label=el('label',t('Part {number} name',{number:index+1}));label.className='control'
      const name=el('input');name.type='text';name.maxLength=96;name.required=true;name.value=part.name
      name.setAttribute('aria-label',label.textContent)
      name.addEventListener('input',()=>{part.name=name.value;invalidateMulti()});label.append(name)
      const list=el('div');list.className='row';list.style.cssText='flex-wrap:wrap;gap:5px;margin:6px 0'
      for(const id of part.regionIds){
        const i=overview?.result.regions.findIndex(r=>r.id===id)??-1
        const chip=button('Area {number}',()=>{part.regionIds=part.regionIds.filter(r=>r!==id);invalidateMulti();drawParts()})
        chip.textContent=t('Area {number}',{number:i+1})+' ×'
        chip.setAttribute('aria-label',t('Remove area {number}',{number:i+1}));list.append(chip)
      }
      const add=button('Add reviewed area',()=>{
        if(!overview||!chosen){multiInfo.textContent=t('Review an area above before adding it.');return}
        const id=chosen.regionId
        if(multiParts.some(p=>p.regionIds.includes(id))){multiInfo.textContent=t('This area already belongs to a part.');return}
        part.regionIds.push(id);invalidateMulti();drawParts()
      })
      const remove=button('Remove part',()=>{multiParts.splice(index,1);invalidateMulti();drawParts()})
      remove.disabled=multiParts.length<=2
      row.append(label,list,add,remove);multiRows.append(row)
    })
    addPart.disabled=multiParts.length>=6
  }
  const addPart=button('Add another part',()=>{if(multiParts.length<6){multiParts.push(createPart());invalidateMulti();drawParts()}})
  const previewMulti=button('Preview separated parts',()=>safe(async()=>{
    invalidateMulti()
    if(!overview){multiInfo.textContent=t('Find areas first.');return}
    const parts=multiParts.map(p=>({name:p.name.trim(),regionIds:[...p.regionIds]}))
    if(parts.some(p=>!p.name||!p.regionIds.length)){multiInfo.textContent=t('Name each part and add at least one reviewed area.');return}
    const args={...base(),packetFingerprint:overview.result.fingerprint,parts,expectedVersion:overview.version}
    const {result,version}=await api('reference_component.multi_preview',args)
    if(!modal.open||!sameProject())return
    multiImage.src='data:image/png;base64,'+result.data;multiWidth=result.layout.width;multiImage.style.width=multiWidth*Number(multiZoom.node.value)+'px';hide(multiImage,false)
    multiInfo.textContent=t('{count} parts ready. Unassigned pixels remain in the original layer of the copy.',{count:parts.length})
    multiLegend.append(el('li',t('Original at 1×')),el('li',t('Remaining source pixels: {count}',{count:result.residualPixels})))
    for(const p of result.parts)multiLegend.append(el('li',p.name+' · '+t('{count} pixels',{count:p.pixels})))
    multiReview={...args,fingerprint:result.fingerprint,expectedVersion:version}
    saveMulti.disabled=false
  },multiInfo))
  const saveMulti=button('Save multipart editable copy',()=>safe(async()=>{
    if(!multiReview)return
    try{await change('reference_component.multi_apply',multiReview,true);modal.close()}
    catch(error){invalidateMulti();throw error}
  },multiInfo))
  saveMulti.className='primary'
  function resetMulti(){multiParts=[createPart(),createPart()];invalidateMulti();drawParts()}
  multi.append(el('summary',t('Separate several reviewed parts')),
    el('p',t('Choose an area above, then add it to a named part. Review each part and save once. Unassigned pixels stay in the remaining layer.')),
    multiRows,addPart,previewMulti,saveMulti,multiInfo,multiZoom.wrap,multiScroll,multiLegend)
  resetMulti()
  actions.append(scan,accept,button('Close',()=>modal.close()))
  work.append(grouping.wrap,priorLabel,choices.wrap,...(asset.hasSelection?[combine.wrap]:[]),actions,picture,info,status,multi,vision,...(asset.hasSelection?[expand]:[]))
  modal.append(el('h2',t('Suggest material areas')),
    el('p',t('Review the proposed pixels before selecting them. Names can come from layer labels or match reviewed examples. Check every suggestion. No artwork changes.')),work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal)
  modal.showModal()
}
