import {t as translate} from './i18n.js'
import {createVisionRefinement} from './reference-vision-refinement.js'

const schemaDescription={
  packetFingerprint:'<copy the exact fingerprint from the packet>',
  parts:[
    {name:'part name',materialHint:'unknown',regionIds:['<region id from packet>'],
      geometry:[{op:'add',shape:'rect',x:0,y:0,width:1,height:1},
        {op:'subtract',shape:'polygon',points:[[0,0],[1,0],[0,1]]}]},
    {name:'other distinct part',materialHint:'unknown',regionIds:['<different region id>']},
  ],
}
export function packetPrompt(packet){
  return [
    'Review the accompanying SpriteForge PNG and metadata. Return ONLY a JSON object, no prose or Markdown.',
    'Propose 2–6 visually distinct, non-overlapping visible parts. Uncertain pixels must remain unassigned; do not invent hidden pixels or guess materials.',
    'Use the actual region IDs listed in the metadata, not the labels shown in the image. Optional geometry is applied in order using integer native pixel-edge coordinates (origin upper-left); never use the enlarged preview coordinates.',
    'Each part needs actual region IDs or an add geometry operation. Add/subtract rect or polygon edits only; respect protected pixels and transparent background. A materialHint is optional and must be one of the provided values, otherwise use unknown.',
    'Copy packetFingerprint exactly. Never return executable code, drawing commands, a new image, or extra fields. The user will inspect the actual layer separation before approving.',
    'Example shape (illustrative placeholders only; replace these coordinates and IDs with real evidence):',
    JSON.stringify({...schemaDescription,packetFingerprint:packet.packetFingerprint},null,2),
  ].join('\n')
}
export function parseVisionProposal(text,packetFingerprint){
  if(typeof text!=='string'||text.length>100_000)throw Error('The proposal is too large. Use at most 100,000 characters of JSON.')
  let value
  try{value=JSON.parse(text)}catch{throw Error('Paste a valid JSON object, without Markdown or extra text.')}
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['packetFingerprint','parts'].includes(k))||!Array.isArray(value.parts))
    throw Error('The proposal must contain only packetFingerprint and parts.')
  if(value.packetFingerprint!==packetFingerprint)throw Error('This proposal belongs to a different packet. Create a new packet and review its JSON.')
  if(value.parts.length<2||value.parts.length>6)throw Error('Propose between two and six parts.')
  return value.parts
}
// A second-pass proposal is bound to the exact reviewed mask, not just
// the original source packet. It is still only a local draft.
export function parseVisionCorrection(text,packetFingerprint,reviewFingerprint){
  if(typeof text!=='string'||text.length>100_000)throw Error('The proposal is too large. Use at most 100,000 characters of JSON.')
  let value
  try{value=JSON.parse(text)}catch{throw Error('Paste a valid JSON object, without Markdown or extra text.')}
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).sort().join(',')!=='packetFingerprint,parts,reviewFingerprint')
    throw Error('The correction must contain packetFingerprint, reviewFingerprint and parts.')
  if(value.reviewFingerprint!==reviewFingerprint)throw Error('This correction belongs to a different reviewed separation.')
  return parseVisionProposal(JSON.stringify({packetFingerprint:value.packetFingerprint,parts:value.parts}),packetFingerprint)
}
export function overlapDiagnostic(message){
  const prefix='Selected part regions overlap: '
  if(typeof message!=='string'||!message.startsWith(prefix))return null
  try{
    const data=JSON.parse(message.slice(prefix.length))
    if(!Number.isInteger(data.uniquePixels)||!Array.isArray(data.pairs)||!data.pairs.length)return null
    const pairs=data.pairs.filter(p=>Array.isArray(p.parts)&&p.parts.length===2&&p.parts.every(v=>typeof v==='string')&&
      Array.isArray(p.first)&&p.first.length===2&&p.first.every(Number.isInteger)&&Number.isInteger(p.count))
    if(!pairs.length)return null
    return {uniquePixels:data.uniquePixels,pairs}
  }catch{return null}
}
export function visionProviderConsent(provider,confirmed){
  if(!confirmed||provider?.enabled!==true||!provider.provider||!provider.model||!provider.destinationHost)
    throw Error('Confirm the displayed vision service before sending.')
  return {provider:provider.provider,model:provider.model,destinationHost:provider.destinationHost,confirm:true}
}
export function visionProviderUsage(usage){
  const entries=Object.entries(usage??{}).filter(([key,value])=>['input_tokens','output_tokens','total_tokens','prompt_tokens','completion_tokens','inputTokens','outputTokens','totalTokens','promptTokens','completionTokens'].includes(key)&&Number.isFinite(value)&&value>=0)
  return entries.map(([key,value])=>key+': '+value).join(' · ')
}
export function openReferenceVision({asset,layer,api,change,sameTarget,manual,t=translate}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.addEventListener('click',fn);return n}
  const title='Vision proposal review',modal=el('dialog'),work=el('section'),status=el('div')
  modal.setAttribute('aria-label',t(title))
  modal.style.cssText='width:min(710px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
  status.setAttribute('role','status')
  status.style.cssText='background:var(--surface,#24242b);border:1px solid var(--border,#54515b);padding:8px;border-radius:6px;margin:8px 0;overflow-wrap:anywhere'
  status.hidden=true
  const notice=(message,show=false)=>{status.textContent=message;status.hidden=!message;if(message&&show)status.scrollIntoView({block:'nearest'})}
  function reportError(message){
    const overlap=overlapDiagnostic(message)
    if(!overlap){notice(t(message),true);return}
    const first=overlap.pairs[0]
    notice(t('Parts overlap at {count} pixels. First: {a} / {b} ({x}, {y}).',{count:overlap.uniquePixels,a:first.parts[0],b:first.parts[1],x:first.first[0],y:first.first[1]}))
    const detail=el('details'),raw=el('pre')
    detail.append(el('summary','Full overlap diagnostics'))
    raw.style.cssText='max-height:170px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:12px'
    raw.textContent=message;detail.append(raw);status.append(detail)
    status.scrollIntoView({block:'nearest'})
  }
  const mode=el('select'),modeLabel=el('label','Region method')
  modeLabel.className='control';modeLabel.append(mode)
  for(const [key,label] of [['color-family','Color family'],['connected','Connected regions'],['auto','Automatic region method']])mode.append(new Option(t(label),key))
  mode.style.minHeight='44px'
  const packetBox=el('section'),reviewBox=el('section'),packetDetails=el('details'),proposalDetails=el('details')
  packetDetails.append(el('summary','Packet image and model instructions'))
  proposalDetails.append(el('summary','Original model proposal JSON'))
  for(const section of [packetDetails,proposalDetails])section.style.cssText='margin:8px 0;min-width:0'
  packetDetails.open=proposalDetails.open=true
  const image=(alt)=>{
    const scroller=el('div'),img=el('img')
    scroller.style.cssText='max-width:100%;max-height:350px;overflow:auto;background:#45414c'
    img.alt=t(alt);img.style.cssText='display:block;max-width:none;height:auto;image-rendering:pixelated'
    scroller.append(img);return {scroller,img}
  }
  const packetImage=image('Vision packet source and regions'),reviewImage=image('Validated layer separation'),correctionImage=image('Second-pass review evidence')
  const packetZoom=el('select'),reviewZoom=el('select')
  for(const zoom of [packetZoom,reviewZoom]){
    for(const factor of [1,2])zoom.append(new Option(factor+'×',factor))
    zoom.style.minHeight='44px'
  }
  packetZoom.setAttribute('aria-label',t('Packet zoom'));reviewZoom.setAttribute('aria-label',t('Review zoom'))
  function zoom(img,node){if(img.naturalWidth)img.style.width=(img.naturalWidth*Number(node.value))+'px'}
  packetZoom.addEventListener('change',()=>zoom(packetImage.img,packetZoom));reviewZoom.addEventListener('change',()=>zoom(reviewImage.img,reviewZoom))
  const notes=el('textarea'),notesLabel=el('label','Vision instructions and packet metadata')
  notesLabel.className='control';notesLabel.append(notes)
  notes.readOnly=true;notes.rows=7;notes.style.cssText='display:block;width:100%;min-width:0;box-sizing:border-box;resize:vertical;white-space:pre-wrap'
  const input=el('textarea'),inputLabel=el('label','Paste model proposal JSON')
  inputLabel.className='control';inputLabel.append(input)
  input.rows=8;input.maxLength=100000;input.spellcheck=false;input.style.cssText='width:100%;min-width:0;box-sizing:border-box;resize:vertical;white-space:pre-wrap'
  input.placeholder='{"packetFingerprint":"…","parts":[…]}'
  const omitGuarded=el('input'),omitLabel=el('label','Exclude saved protected pixels locally (keep them unchanged).')
  omitGuarded.type='checkbox';omitLabel.className='toggle';omitLabel.prepend(omitGuarded)
  const autoRefine=el('input'),autoLabel=el('label','Suggest conservative one-pixel contour additions.')
  autoRefine.type='checkbox';autoLabel.className='toggle';autoLabel.prepend(autoRefine)
  const approval=el('input'),approvalLabel=el('label','I reviewed the actual layer preview and want to save one editable copy.')
  approval.type='checkbox';approvalLabel.className='toggle';approvalLabel.prepend(approval)
  const details=el('ul'),partWarnings=el('p')
  const providerBox=el('section'),providerStatus=el('p'),suggestProviderStatus=el('p'),revisionProviderStatus=el('p'),providerOutcome=el('p'),revisionProviderOutcome=el('p'),providerDraft=el('details'),providerJson=el('textarea')
  providerStatus.setAttribute('role','status');providerStatus.style.overflowWrap='anywhere'
  for(const info of [providerOutcome,revisionProviderOutcome,suggestProviderStatus,revisionProviderStatus]){info.setAttribute('aria-live','polite');info.style.overflowWrap='anywhere'}
  providerJson.readOnly=true;providerJson.rows=5;providerJson.style.cssText='width:100%;box-sizing:border-box;resize:vertical'
  providerDraft.append(el('summary','Unvalidated provider proposal JSON'),providerJson);providerDraft.hidden=true
  const suggestConsent=el('input'),reviseConsent=el('input')
  const suggestLabel=el('label','I consent to send this sprite packet to the displayed vision service.'),reviseLabel=el('label','I consent to send this reviewed separation to the displayed vision service.')
  for(const [label,input] of [[suggestLabel,suggestConsent],[reviseLabel,reviseConsent]]){input.type='checkbox';label.className='toggle';label.prepend(input)}
  let configuredProvider=null
  const revisionCompare=el('section'),revisionSummary=el('p'),revisionParts=el('ul'),previousDetails=el('details'),previousImage=image('Previous validated separation')
  revisionCompare.hidden=true;previousDetails.append(el('summary','Inspect previous validated separation'),previousImage.scroller)
  let packet=null,review=null,reviewResult=null,previousReview=null,correction=null,busy=false,sequence=0,editor
  const current=()=>modal.open&&sameTarget()
  const download=(name,data,mime)=>{
    const blob=new Blob([data],{type:mime}),url=URL.createObjectURL(blob),a=el('a')
    a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  function invalidateReview(){
    sequence++;review=null;reviewResult=null;previousReview=null;correction=null;reviewBox.hidden=true;approval.checked=false;apply.disabled=true
    revisionCompare.hidden=true;previousDetails.open=false;previousImage.img.removeAttribute('src');revisionSummary.textContent='';revisionParts.replaceChildren()
    suggestConsent.checked=reviseConsent.checked=false;providerDraft.hidden=true;providerJson.value='';syncProvider()
    correctionDetails.hidden=true;correctionDetails.open=false;correctionImage.img.removeAttribute('src');correctionInput.value='';correctionNotes.value=''
    editor?.invalidateHighlight();reviewImage.img.removeAttribute('src');details.replaceChildren();partWarnings.textContent='';notice('')
  }
  function invalidatePacket(){
    invalidateReview();packet=null;packetBox.hidden=true;packetDetails.open=proposalDetails.open=true;packetImage.img.removeAttribute('src');notes.value='';input.value='';omitGuarded.checked=autoRefine.checked=false;editor?.clear();preview.disabled=true;providerOutcome.textContent=revisionProviderOutcome.textContent='';providerDraft.hidden=true;providerJson.value='';syncProvider()
  }
  mode.addEventListener('change',invalidatePacket)
  input.addEventListener('input',()=>{invalidateReview();editor?.clear();preview.disabled=!packet||!input.value.trim()})
  approval.addEventListener('change',()=>{apply.disabled=!review||!approval.checked})
  omitGuarded.addEventListener('change',invalidateReview)
  autoRefine.addEventListener('change',invalidateReview)
  async function run(fn,{keepReview=false}={}){
    if(busy||!current())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(error){if(modal.open){if(!keepReview)invalidateReview();reportError(error?.message??String(error))}}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const create=button('Create vision packet',()=>run(async()=>{
    invalidatePacket()
    const token=sequence
    const {result,version}=await api('reference_vision.packet',{assetId:asset.id,layerId:layer.id,mode:mode.value})
    if(!current()||token!==sequence)return
    const {data,mimeType,...meta}=result
    packet={...meta,data,mimeType,reviewedVersion:result.reviewedVersion??version,mode:mode.value}
    packetImage.img.src='data:image/png;base64,'+data
    await packetImage.img.decode()
    if(!current()||token!==sequence)return
    zoom(packetImage.img,packetZoom)
    const {data:_pixels,mimeType:_mime,...metadata}=packet
    notes.value=JSON.stringify({instructions:packetPrompt(packet),...metadata},null,2)
    packetBox.hidden=false;syncProvider()
    notice(t('Packet prepared locally. Nothing has been sent to an external service.'))
  }))
  const downloadPng=button('Download packet PNG',()=>{
    if(!packet||busy||!current())return
    const bytes=Uint8Array.from(atob(packet.data),c=>c.charCodeAt(0))
    download(packet.fileName??'reference-vision-packet.png',bytes,'image/png')
  })
  const downloadJson=button('Download packet JSON',()=>{
    if(packet&&!busy&&current())download('reference-vision-packet.json',notes.value,'application/json')
  })
  const preview=button('Validate proposal and preview',()=>run(async()=>{
    if(!packet)return
    if(editor.started){notice(t('Finish or clear the current correction before previewing.'),true);return}
    invalidateReview()
    const token=sequence
    let parts
    try{parts=editor.parts??parseVisionProposal(input.value,packet.packetFingerprint)}
    catch(e){packetDetails.open=false;proposalDetails.open=true;throw e}
    if(!editor.parts)editor.load(parts,packet,packetImage.img)
    // Keep text available, but place the visual work first after any parse.
    packetDetails.open=proposalDetails.open=false
    const args={assetId:asset.id,layerId:layer.id,mode:packet.mode,packetFingerprint:packet.packetFingerprint,
      expectedVersion:packet.reviewedVersion,parts,...(omitGuarded.checked?{omitProtected:true}:{}),...(autoRefine.checked?{refineContours:true}:{})}
    const {result,version}=await api('reference_vision.review',args)
    if(!current()||token!==sequence)return
    await displayReview(result,version,args,token)
  }))
  async function displayReview(result,version,args,token){
    reviewImage.img.src='data:image/png;base64,'+result.data
    await reviewImage.img.decode()
    if(!current()||token!==sequence)return
    zoom(reviewImage.img,reviewZoom)
    editor.setReviewed(reviewImage.img,result.layout)
    details.replaceChildren()
    for(const part of result.parts){
      const row=el('li')
      row.textContent=t('{name} · {count} pixels · Model hint: {material}',{name:part.name,count:part.pixels,material:t(part.materialHint??'unknown')})
      if(part.omittedTransparentPixels)row.append(' '+t('Transparent pixels omitted: {count}',{count:part.omittedTransparentPixels}))
      if(part.contourAddedPixels)row.append(' '+t('Contour pixels added: {count}',{count:part.contourAddedPixels}))
      if(part.omittedProtectedPixels)row.append(' '+t('Protected pixels omitted: {count}',{count:part.omittedProtectedPixels}))
      details.append(row)
    }
    partWarnings.textContent=t('Unassigned pixels: {count}. They stay in the original layer of the copy.',{count:result.residualPixels})
    if(result.omittedTransparentPixels)partWarnings.append(' '+t('Transparent pixels omitted: {count}',{count:result.omittedTransparentPixels}))
    if(result.omittedProtectedPixels)partWarnings.append(' '+t('Protected pixels omitted: {count}',{count:result.omittedProtectedPixels}))
    if(result.refinement)partWarnings.append(' '+t('Automatic contour additions: {addedPixels} · abstained: {abstainedPixels} · contested: {contestedPixels} · unsafe: {unsafePixels} · excluded: {excludedPixels}.',result.refinement))
    review={...args,expectedVersion:result.reviewedVersion??version,fingerprint:result.fingerprint,approved:true}
    reviewResult=result
    reviewBox.hidden=false;approval.checked=false;apply.disabled=true;syncProvider()
    notice(t('Validated geometry, not semantic recognition. Compare the original, residual and proposed parts before approving.'))
  }
  const correctionDetails=el('details'),correctionInput=el('textarea'),correctionNotes=el('textarea')
  correctionDetails.hidden=true
  correctionDetails.style.cssText='margin:8px 0;min-width:0'
  for(const area of [correctionInput,correctionNotes]){area.rows=5;area.style.cssText='display:block;width:100%;box-sizing:border-box;resize:vertical;white-space:pre-wrap'}
  correctionInput.maxLength=100000;correctionInput.spellcheck=false;correctionNotes.readOnly=true
  correctionInput.addEventListener('input',()=>{reviseConsent.checked=false;previousReview=null;revisionCompare.hidden=true;previousImage.img.removeAttribute('src');syncProvider()})
  const correctionInputLabel=el('label','Paste revised proposal JSON'),correctionNotesLabel=el('label','Second-pass instructions and metadata')
  correctionInputLabel.className=correctionNotesLabel.className='control'
  correctionInputLabel.append(correctionInput);correctionNotesLabel.append(correctionNotes)
  const createCorrection=button('Prepare second-pass evidence',()=>run(async()=>{
    if(!review||editor.started)return
    const token=sequence,{approved:_,...request}=review
    const {result}=await api('reference_vision.correction_packet',request)
    if(!current()||token!==sequence)return
    if(result.fingerprint!==review.fingerprint||result.packetFingerprint!==packet.packetFingerprint)throw Error('This correction belongs to a different reviewed separation.')
    const {data,mimeType,...metadata}=result
    correction={...metadata,data,mimeType}
    correctionImage.img.src='data:image/png;base64,'+data
    await correctionImage.img.decode()
    if(!current()||token!==sequence)return
    correctionNotes.value=JSON.stringify(metadata,null,2)
    correctionDetails.hidden=false;correctionDetails.open=true;correctionInput.value=''
    notice(t('Second-pass evidence prepared locally. Nothing has been sent.'))
  }))
  const downloadCorrectionPng=button('Download second-pass PNG',()=>{
    if(correction&&!busy&&current()){
      download(correction.fileName??'reference-correction-packet.png',Uint8Array.from(atob(correction.data),c=>c.charCodeAt(0)),'image/png')
    }
  })
  const downloadCorrectionJson=button('Download second-pass JSON',()=>{
    if(correction&&!busy&&current())download('reference-correction-packet.json',correctionNotes.value,'application/json')
  })
  const loadCorrection=button('Load revised visual draft',()=>{
    if(!review||!correction||busy||!current()||editor.started)return
    try{
      const parts=parseVisionCorrection(correctionInput.value,packet.packetFingerprint,review.fingerprint)
      // Keep the replacement proposal available in the original JSON field.
      // It does not change the project; fresh validation and approval required.
      input.value=JSON.stringify({packetFingerprint:packet.packetFingerprint,parts},null,2)
      invalidateReview();editor.clear();editor.load(parts,packet,packetImage.img)
      preview.disabled=false
      notice(t('Revised draft loaded. Validate and preview again before saving.'),true)
    }catch(e){reportError(e?.message??String(e))}
  })
  function syncProvider(){
    const available=configuredProvider?.enabled===true
    suggestConsent.disabled=!available||!packet
    reviseConsent.disabled=!available||!review
    suggestButton.disabled=!available||!packet||!suggestConsent.checked
    reviseButton.disabled=!available||!review||!reviseConsent.checked
  }
  suggestConsent.addEventListener('change',syncProvider);reviseConsent.addEventListener('change',syncProvider)
  async function loadProvider(){
    // Listing startup configuration is local and sends neither images nor prompts.
    try{
      const {result}=await api('reference_vision.provider_list',{})
      if(!current())return
      configuredProvider=result.providers?.find(p=>p.enabled===true)??null
      if(configuredProvider)providerStatus.textContent=t('Configured vision service: {provider} · Model: {model} · Destination: {destination}',{
        provider:configuredProvider.provider,model:configuredProvider.model,destination:configuredProvider.destinationHost})
      else{
        providerStatus.textContent=t('No enabled vision service. Continue with the local manual packet.')
        const disabled=result.providers?.[0]
        if(disabled?.model&&disabled?.destinationHost)providerStatus.append(' '+t('Disabled configuration: {model} · {destination}',{model:disabled.model,destination:disabled.destinationHost}))
      }
    }catch{
      if(current())providerStatus.textContent=t('Vision service configuration unavailable. Continue with the local manual packet.')
    }
    if(current()){suggestProviderStatus.textContent=revisionProviderStatus.textContent=providerStatus.textContent;syncProvider()}
  }
  function providerResultMessage(result,revision){
    const usage=visionProviderUsage(result.usage)
    const outcome=revision?revisionProviderOutcome:providerOutcome
    outcome.textContent=t('Vision service response: {model} · {destination}',{model:result.model,destination:result.destinationHost})
    if(usage)outcome.append(' · '+t('Usage reported by service')+': '+usage)
  }
  const providerRequest=revision=>run(async()=>{
    if(!packet||revision&&!review||editor.started){
      notice(t('Finish or clear the current correction before previewing.'),true);return
    }
    const consent=revision?reviseConsent:suggestConsent
    const confirmed=visionProviderConsent(configuredProvider,consent.checked)
    // Approval is one-time per external request even if it fails.
    suggestConsent.checked=reviseConsent.checked=false;approval.checked=false;apply.disabled=true;syncProvider()
    providerDraft.hidden=true;providerJson.value='';providerOutcome.textContent=revisionProviderOutcome.textContent=''
    const token=sequence,requestedReview=review,requestedResult=reviewResult
    const base={assetId:asset.id,layerId:layer.id,mode:packet.mode,packetFingerprint:packet.packetFingerprint,
      expectedVersion:revision?requestedReview.expectedVersion:packet.reviewedVersion,
      ...(revision?{parts:requestedReview.parts,reviewFingerprint:requestedReview.fingerprint}:{})}
    const switches=revision?requestedReview:{omitProtected:omitGuarded.checked,refineContours:autoRefine.checked}
    const args={...base,...confirmed,...(switches.omitProtected?{omitProtected:true}:{}),...(switches.refineContours?{refineContours:true}:{})}
    const {result,version}=await api(revision?'reference_vision.revise':'reference_vision.suggest',args)
    if(!current()||token!==sequence)return
    providerResultMessage(result,revision)
    if(result.status!=='ready'||result.validated!==true){
      if(result.proposal){
        (revision?revisionProviderOutcome:providerOutcome).after(providerDraft)
        providerJson.value=JSON.stringify(result.proposal,null,2);providerDraft.hidden=false
      }
      notice(t('Provider proposal was not validated. Existing draft remains unchanged.')+' '+t(result.diagnostic?.message??'Review the manual packet and try again.'),true)
      return
    }
    const proposal=JSON.stringify(result.proposal)
    const parts=revision?parseVisionCorrection(proposal,packet.packetFingerprint,requestedReview.fingerprint):parseVisionProposal(proposal,packet.packetFingerprint)
    const reviewArgs={assetId:asset.id,layerId:layer.id,mode:packet.mode,packetFingerprint:packet.packetFingerprint,
      expectedVersion:args.expectedVersion,parts,...(args.omitProtected?{omitProtected:true}:{}),...(args.refineContours?{refineContours:true}:{})}
    // The service result is already core-validated; only render it and reset
    // approval. Never issue another provider call or apply it automatically.
    invalidateReview();editor.clear()
    input.value=JSON.stringify({packetFingerprint:packet.packetFingerprint,parts},null,2)
    editor.load(parts,packet,packetImage.img);preview.disabled=false
    packetDetails.open=proposalDetails.open=false
    await displayReview(result,version,reviewArgs,sequence)
    if(revision&&current()&&review&&requestedReview&&requestedResult){
      previousReview={review:requestedReview,result:requestedResult}
      const d=result.revisionDelta
      revisionSummary.textContent=d?t('Revision changes: {addedPixels} assigned · {removedPixels} unassigned · {reassignedPixels} reassigned · {unchangedSelectedPixels} unchanged.',d):t('Compare the revised preview with the previous validated separation.')
      if(d?.materialHintChanges)revisionSummary.append(' '+t('Unverified material hint changes: {count}',{count:d.materialHintChanges}))
      for(const p of d?.parts??[]){const item=el('li');item.textContent=t('{name}: +{addedPixels} / −{removedPixels} pixels',p);revisionParts.append(item)}
      previousImage.img.src='data:image/png;base64,'+requestedResult.data
      revisionCompare.hidden=false
    }
  },{keepReview:true})
  const suggestButton=button('Send packet for vision suggestion',()=>providerRequest(false))
  const reviseButton=button('Send reviewed separation for revision',()=>providerRequest(true))
  const restorePrevious=button('Restore previous reviewed draft',()=>run(async()=>{
    if(!previousReview||!review||!packet||editor.started)return
    approval.checked=false;apply.disabled=true;reviseConsent.checked=false;syncProvider()
    const token=sequence,snapshot=previousReview,{approved:_,fingerprint,...args}=snapshot.review
    // Revalidate the old exact proposal at its original project version. The
    // previous image is only a visual comparison, never an authority to save.
    const {result,version}=await api('reference_vision.review',args)
    if(!current()||token!==sequence)return
    if(result.fingerprint!==fingerprint)throw Error('The prior reviewed separation changed; create a new packet.')
    invalidateReview();editor.clear()
    omitGuarded.checked=!!args.omitProtected;autoRefine.checked=!!args.refineContours
    input.value=JSON.stringify({packetFingerprint:packet.packetFingerprint,parts:args.parts},null,2)
    editor.load(args.parts,packet,packetImage.img);preview.disabled=false
    await displayReview(result,version,args,sequence)
    notice(t('Previous reviewed draft restored locally. Review and approve again before saving.'))
  },{keepReview:true}))
  const apply=button('Save reviewed editable copy',()=>run(async()=>{
    if(!review||!approval.checked)return
    if(editor.started){notice(t('Finish or clear the current correction before saving.'),true);return}
    await change('reference_vision.apply',review,true);modal.close()
  }))
  apply.className='primary';apply.disabled=preview.disabled=true
  editor=createVisionRefinement({t,changed:()=>{invalidateReview();notice(t('Visual draft changed. Validate and preview again before saving.'))},report:message=>notice(message,true),allowInput:()=>!busy&&current(),preview:()=>preview.click()})
  const row=(...items)=>{const n=el('div');n.className='row';n.style.cssText='gap:8px;flex-wrap:wrap;margin:8px 0';n.append(...items);return n}
  packetDetails.append(row(packetZoom,downloadPng,downloadJson),packetImage.scroller,notesLabel,
    el('p','If you choose to use a vision model, share only the downloaded PNG and JSON with that model yourself. Paste its JSON here. Manual review remains available without a provider.'))
  proposalDetails.append(el('p','Editing the original JSON resets visual corrections.'),inputLabel)
  packetBox.append(el('h3','1. Review or download the packet'),packetDetails,providerBox,proposalDetails,omitLabel,autoLabel,preview,editor.controls)
  providerBox.append(el('h3','Optional configured vision service'),el('p','Only after your explicit confirmation, the current sprite’s visible composite PNG and region/coordinate evidence are sent to the displayed service in one request. Token charges and service retention may apply. A successful suggestion replaces the local draft only; saving always requires separate approval.'),suggestProviderStatus,el('p','Protected pixels may still be visible in the sent image; protection prevents edits, not data sharing.'),suggestLabel,suggestButton,providerOutcome,providerDraft)
  correctionDetails.append(el('summary','Optional second-pass correction'),el('p','Share these files with a vision model only if you choose. A revised proposal is a draft, not an automatic edit.'),row(downloadCorrectionPng,downloadCorrectionJson),correctionImage.scroller,correctionNotesLabel,correctionInputLabel,loadCorrection)
  revisionCompare.append(el('h3','Compare provider revision'),revisionSummary,el('p','Pixel changes describe geometry, not improvement. Inspect the previous and revised previews before accepting.'),revisionParts,previousDetails,restorePrevious)
  reviewBox.append(el('h3','2. Inspect and approve the separation'),row(reviewZoom),reviewImage.scroller,details,partWarnings,revisionCompare,el('p','Optional provider revision sends the reviewed sprite image, previous proposal, coordinates and diagnostics to the same displayed service in one request. Charges and retention may apply. A successful revision replaces the draft only.'),revisionProviderStatus,el('p','Protected pixels may still be visible in the sent image; protection prevents edits, not data sharing.'),reviseLabel,reviseButton,revisionProviderOutcome,createCorrection,correctionDetails,approvalLabel,apply)
  packetBox.hidden=reviewBox.hidden=true
  const fallback=button('Use manual captured selections instead',()=>{if(!busy&&current()){modal.close();manual()}})
  work.append(providerStatus,modeLabel,create,packetBox,reviewBox)
  modal.append(el('h2',title),el('p',layer.name),
    el('p','Make a local review packet from this layer. External model suggestions are optional and never trusted until the core validates them and you approve the actual pixels. No artwork changes during review.'),
    status,work,row(fallback,button('Close',()=>modal.close())))
  modal.addEventListener('close',()=>{sequence++;modal.remove()},{once:true})
  document.body.append(modal);modal.showModal();syncProvider();loadProvider()
}
