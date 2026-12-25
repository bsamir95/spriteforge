import {t as translate,errorText} from './i18n.js'

export function openApproxGrid({api,change,sameProject,getVersion,t=translate}){
 const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
 const dialog=el('dialog'),body=el('section'),status=el('p'),choices=el('fieldset')
 dialog.className='modular-dialog pixel-refinement-dialog approx-grid-dialog'
 dialog.setAttribute('aria-label',t('Review approximate pixel grid'))
 body.className='modular-work';status.className='modular-status';status.setAttribute('role','status')
 choices.className='refinement-candidates';choices.hidden=true
 const field=(key,node)=>{const l=el('label',key);l.className='control';node.setAttribute('aria-label',t(key));l.append(node);return l}
 const input=Object.assign(el('input'),{type:'file',accept:'.png,.jpg,.jpeg,image/png,image/jpeg'})
 const name=Object.assign(el('input'),{type:'text',maxLength:96,value:t('Approximate native pixels'),required:true})
 const zoom=el('select');for(const z of [1,2,4,8])zoom.append(new Option(z+'×',String(z)))
 const pictures=el('div');pictures.className='refinement-pictures';pictures.hidden=true
 const original=el('img'),recovered=el('img'),native=el('img')
 original.alt=t('Original pixel image');recovered.alt=t('Recovered grid at matching scale');native.alt=t('Recovered native pixel sprite')
 function figure(img,key,clip=false){
  const f=el('figure'),caption=el('figcaption',key),viewport=el('div')
  viewport.className='refinement-image-scroll'
  let wrapper=null
  if(clip){wrapper=el('div');wrapper.style.cssText='position:relative;overflow:hidden;';img.style.position='absolute';wrapper.append(img);viewport.append(wrapper)}
  else viewport.append(img)
  f.append(caption,viewport);return {f,caption,viewport,wrapper}
 }
 const before=figure(original,'Original pixel image',true),after=figure(recovered,'Recovered grid at matching scale'),one=figure(native,'Recovered native pixel sprite')
 one.f.style.gridColumn='1 / -1'
 pictures.append(before.f,after.f,one.f);after.f.hidden=one.f.hidden=true
 const dimensions=el('p'),reason=el('p'),evidence=el('p'),metrics=el('p'),metricDetails=el('p'),palette=el('p')
 const alternatives=Object.assign(el('input'),{type:'checkbox'}),alternativesLabel=el('label')
 alternatives.setAttribute('aria-label',t('Review coarser lossy grid alternatives'));alternativesLabel.className='toggle'
 alternativesLabel.append(alternatives,document.createTextNode(t('Review coarser lossy grid alternatives')))
 const ack=Object.assign(el('input'),{type:'checkbox'}),ackLabel=el('label')
 ack.setAttribute('aria-label',t('Acknowledge approximate pixel loss'));ackLabel.className='toggle';ackLabel.hidden=true
 ackLabel.append(ack,document.createTextNode(t('I reviewed the changed pixels and accept this lossy editable copy.')))
 let busy=false,inspection=null,selected=null,review=null,sourceData=null,epoch=0
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.onclick=fn;return n}
 const scan=button('Inspect approximate grid',()=>void run(inspect))
 const preview=button('Preview approximate grid',()=>void run(previewGrid))
 const save=button('Save approximate editable copy',()=>void run(saveCopy));save.className='primary'
 function sync(){
  scan.disabled=busy||!input.files?.length
  preview.disabled=busy||!selected||!sourceData
  save.disabled=busy||!review||!ack.checked||!name.value.trim()
  choices.disabled=busy
 }
 function size(img,w,h){img.style.width=w+'px';img.style.height=h+'px'}
 function resize(){
  if(!inspection)return
  const z=Number(zoom.value),crop=review?.candidate.crop??{x:0,y:0,width:inspection.width,height:inspection.height}
  size(original,inspection.width*z,inspection.height*z)
  original.style.left=(-crop.x*z)+'px';original.style.top=(-crop.y*z)+'px'
  before.wrapper.style.width=crop.width*z+'px';before.wrapper.style.height=crop.height*z+'px'
  before.caption.textContent=t(review?'Original reviewed crop':'Original pixel image')
  if(review){size(recovered,review.width*review.candidate.scale*z,review.height*review.candidate.scale*z);size(native,review.width,review.height)}
 }
 function clearReview(){
  review=null;ack.checked=false;ackLabel.hidden=true
  recovered.removeAttribute('src');native.removeAttribute('src');after.f.hidden=one.f.hidden=true
  metrics.textContent=metricDetails.textContent=palette.textContent=''
  resize();sync()
 }
 function reset(){
  epoch++;inspection=null;selected=null;sourceData=null;choices.hidden=true;choices.replaceChildren()
  original.removeAttribute('src');pictures.hidden=true;dimensions.textContent=reason.textContent=evidence.textContent=status.textContent=''
  clearReview()
 }
 const alive=()=>dialog.open&&sameProject()
 async function run(fn){
  if(busy)return
  if(!sameProject()){clearReview();status.textContent=t('Project changed; reopen pixel grid recovery.');return}
  busy=true;body.inert=true;dialog.setAttribute('aria-busy','true');sync()
  try{await fn()}catch(e){if(dialog.open){clearReview();status.textContent=errorText(e)}}
  finally{busy=false;body.inert=false;dialog.removeAttribute('aria-busy');sync()}
 }
 input.onchange=reset;alternatives.onchange=reset;name.oninput=sync;ack.onchange=sync;zoom.onchange=resize
 const percent=v=>(Number(v)*100).toFixed(2)
 async function inspect(){
  reset()
  const f=input.files?.[0],token=epoch,versionAtStart=getVersion()
  if(!f)return
  if(f.size>9000000)throw Error(t('Reference image exceeds 9 MB'))
  const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reader.onabort=()=>reject(Error(t('Could not read the reference image')));reader.readAsDataURL(f)})
  if(!alive()||epoch!==token||input.files?.[0]!==f)return
  if(getVersion()!==versionAtStart)throw Error(t('Project changed; inspect the grid again.'))
  const data=url.split(',')[1],{result:r,version}=await api('pixel_refinement.approx_grid_inspect',{data,expectedVersion:versionAtStart,...(alternatives.checked?{includeExactAlternatives:true}:{})})
  if(!alive()||epoch!==token||input.files?.[0]!==f)return
  if(version!==versionAtStart||getVersion()!==version)throw Error(t('Project changed; inspect the grid again.'))
  inspection={...r,version};sourceData=data;original.src=url;pictures.hidden=false;resize()
  dimensions.textContent=t('Input: {width} × {height} px',{width:r.width,height:r.height})
  status.textContent=t(r.reason==='exact-and-approximate-grid-scales'?'A loss-free grid also exists. The coarser option deliberately loses detail. Select and review it only if intended.':r.status==='candidate'?'An approximate grid candidate was found. Select and review it.':r.status==='ambiguous'?'Several approximate lattices are possible. Select one manually.':'No reliable approximate grid was found. No image will be changed.')
  reason.textContent=t(({'empty-image':'Image is entirely transparent.','insufficient-two-axis-evidence':'Not enough color transitions on both axes.','exact-grid-available':'An exact grid is available. Use Recover native pixel grid instead.','no-high-confidence-approximate-grid':'Evidence is too weak, conflicting, clipped or would lose too many pixels.','one-approximate-grid':'The supported lattice has measurable pixel loss.','multiple-approximate-grid-scales':'More than one lattice is supported; these are not equivalent native dimensions.'})[r.reason]??'')
  evidence.textContent=t('Strong transitions: X {x}, Y {y}.',{x:r.evidence?.xStrongTransitions??0,y:r.evidence?.yStrongTransitions??0})
  if(r.exactGridScales?.length)evidence.append(' '+t('Loss-free grid scales: {scales}. Use Recover native pixel grid to preserve all source pixels.',{scales:r.exactGridScales.map(v=>v+'×').join(', ')}))
  if(!r.candidates?.length||r.status==='abstain')return
  choices.hidden=false;choices.append(el('legend','Select an explicit pixel grid'))
  for(const [i,c] of r.candidates.entries()){
   const row=el('label'),radio=Object.assign(el('input'),{type:'radio',name:'approx-grid-choice',value:String(i)})
   const detail=el('span'),line=el('span'),crop=el('small'),confidence=el('small'),loss=el('small'),harmonics=el('small')
   line.textContent=t('{scale}× grid · {width} × {height} px · offset {x}, {y}',{scale:c.scale,width:c.nativeWidth,height:c.nativeHeight,x:c.phaseX,y:c.phaseY})
   crop.textContent=t('Crop: {x}, {y} · {width} × {height} px · transparent padding removed: {pixels} px',{...c.crop,pixels:c.transparentPadding.discardedPixels})
   confidence.textContent=t('Heuristic confidence: {score}% (not probability) · alignment X {x}% / Y {y}%',{score:percent(c.confidence.score),x:percent(c.alignment.x.weightedAlignment),y:percent(c.alignment.y.weightedAlignment)})
   loss.textContent=t('Predicted changes: {pixels} RGBA pixels ({percent}%) · {alpha} alpha pixels',{pixels:c.loss.changedPixels,percent:percent(c.loss.changedVisibleFraction),alpha:c.loss.alphaChangedPixels})
   if(c.harmonicScales.length)harmonics.textContent=t('Related harmonic scales: {scales}',{scales:c.harmonicScales.map(v=>v+'×').join(', ')})
   detail.append(line,crop,confidence,loss,harmonics);row.append(radio,detail);choices.append(row)
   radio.onchange=()=>{epoch++;selected=c;clearReview();status.textContent=t('Grid selected. Preview is required before saving.')}
  }
 }
 async function previewGrid(){
  if(!selected||!inspection||!sourceData)return
  clearReview()
  const token=epoch,candidate=selected,versionAtStart=inspection.version,data=sourceData
  if(getVersion()!==versionAtStart)throw Error(t('Project changed; inspect the grid again.'))
  const req={data,candidate,expectedVersion:versionAtStart,...(alternatives.checked?{includeExactAlternatives:true}:{})}
  const {result:r,version}=await api('pixel_refinement.approx_grid_preview',req)
  if(!alive()||token!==epoch||selected!==candidate||sourceData!==data)return
  if(version!==versionAtStart||getVersion()!==version)throw Error(t('Project changed; inspect the grid again.'))
  if(!r.lossy||!r.loss||r.canonicalReconstructionExact)throw Error(t('Approximate grid review did not provide a lossy result.'))
  review={...req,candidate:r.candidate,width:r.width,height:r.height,fingerprint:r.fingerprint}
  recovered.src=native.src='data:image/png;base64,'+r.data;after.f.hidden=one.f.hidden=false;resize()
  const l=r.loss
  metrics.textContent=t('Lossy recovery: {width} × {height} native pixels. {pixels}/{visible} visible-union pixels changed ({percent}%).',{width:r.width,height:r.height,pixels:l.changedPixels,visible:l.visibleUnionPixels,percent:percent(l.changedVisibleFraction)})
  metricDetails.textContent=t('Alpha changed: {alpha} pixels · visibility changed: {visibility} · maximum channel difference: {delta}/255',{alpha:l.alphaChangedPixels,visibility:l.visibilityChangedPixels,delta:l.maxChannelDelta})
  if(r.paletteLocked&&r.outsideProjectPalettePixels)palette.textContent=t('Locked palette: {count} pixels outside palette will be preserved.',{count:r.outsideProjectPalettePixels})
  ackLabel.hidden=false;status.textContent=t('Compare at the same displayed grid scale, then inspect the native 1× result. Saving creates a separate editable copy.')
 }
 async function saveCopy(){
  if(!review||!ack.checked||!name.reportValidity())return
  if(getVersion()!==review.expectedVersion||review.data!==sourceData)throw Error(t('Project changed; inspect the grid again.'))
  const {width,height,...args}=review
  await change('pixel_refinement.approx_grid_create_copy',{...args,name:name.value.trim(),acknowledgeLoss:true},true)
  if(dialog.open)dialog.close()
 }
 const header=el('div');header.className='modular-header';header.append(el('h2','Review approximate pixel grid'),button('Close',()=>dialog.close()))
 body.append(field('Reference PNG or JPEG file',input),field('Asset name',name),alternativesLabel,scan,status,dimensions,reason,evidence,choices,
  preview,field('Matched comparison zoom',zoom),pictures,metrics,metricDetails,palette,ackLabel,save)
 dialog.append(header,el('p','Approximate recovery chooses the existing majority color of each pixel block. It is lossy and never automatic. The original remains unchanged; inspect the predicted changes first.'),body)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();sync()
}
