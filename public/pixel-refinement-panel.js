import {t as translate,errorText} from './i18n.js'

export function openPixelRefinement({api,change,sameProject,getVersion,t=translate}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key)n.textContent=t(key);return n}
  const dialog=el('dialog'),body=el('section'),status=el('p'),result=el('div'),pictures=el('div')
  dialog.className='modular-dialog pixel-refinement-dialog'
  dialog.setAttribute('aria-label',t('Recover native pixel grid'))
  body.className='modular-work';status.setAttribute('role','status');status.className='modular-status'
  pictures.className='refinement-pictures'
  const field=(label,n)=>{const p=el('label',label);p.className='control';n.setAttribute('aria-label',t(label));p.append(n);return p}
  const input=Object.assign(el('input'),{type:'file',accept:'.png,.jpg,.jpeg,image/png,image/jpeg'})
  const rectangular=Object.assign(el('input'),{type:'checkbox'})
  const name=Object.assign(el('input'),{type:'text',maxLength:96,value:'Recovered pixel sprite',required:true})
  name.value=t('Recovered pixel sprite')
  const choices=el('fieldset');choices.className='refinement-candidates';choices.hidden=true
  const zoom=el('select');for(const z of [1,2,4,8])zoom.append(new Option(z+'×',String(z)));zoom.value='1'
  const nativeZoom=el('select');for(const z of [1,2,4,8])nativeZoom.append(new Option(z+'×',String(z)));nativeZoom.value='1'
  const original=el('img'),native=el('img')
  original.alt=t('Original pixel image');native.alt=t('Recovered native pixel sprite')
  const makeFigure=(img,label)=>{const f=el('figure'),viewport=el('div');viewport.className='refinement-image-scroll';viewport.append(img);f.append(el('figcaption',label),viewport);return f}
  const origFigure=makeFigure(original,'Original pixel image'),nativeFigure=makeFigure(native,'Recovered native pixel sprite')
  const dimensions=el('p'),metrics=el('p'),hint=el('p'),evidence=el('p')
  pictures.append(origFigure,nativeFigure);pictures.hidden=true
  let busy=false,inspection=null,chosen=null,review=null,fileData=null
  function button(label,fn){const b=el('button',label);b.type='button';b.onclick=fn;return b}
  const scan=button('Inspect pixel grid',()=>void run(inspect))
  const preview=button('Preview selected grid',()=>void run(reviewGrid))
  const apply=button('Create recovered editable copy',()=>void run(save));apply.className='primary'
  const close=button('Close',()=>dialog.close())
  function sync(){
    scan.disabled=busy||!input.files?.length
    preview.disabled=busy||!chosen||!fileData
    apply.disabled=busy||!review||!name.value.trim()
    choices.disabled=busy
  }
  function clearReview(){
    review=null;native.removeAttribute('src');nativeFigure.hidden=true;metrics.textContent='';sync()
  }
  function reset(){
    inspection=null;chosen=null;fileData=null;choices.hidden=true;choices.replaceChildren();pictures.hidden=true;original.removeAttribute('src');dimensions.textContent='';hint.textContent='';evidence.textContent='';status.textContent='';clearReview()
  }
  async function run(fn){
    if(busy)return
    if(!sameProject()){status.textContent=t('Project changed; reopen pixel grid recovery.');return}
    busy=true;body.inert=true;dialog.setAttribute('aria-busy','true');sync()
    try{await fn()}catch(e){clearReview();status.textContent=errorText(e)}
    finally{busy=false;body.inert=false;dialog.removeAttribute('aria-busy');sync()}
  }
  const alive=()=>dialog.open&&sameProject()
  function imageSize(img,w,h,z=1){img.style.width=(w*z)+'px';img.style.height=(h*z)+'px'}
  zoom.onchange=()=>{if(inspection)imageSize(original,inspection.width,inspection.height,Number(zoom.value));if(review){nativeZoom.value=zoom.value;imageSize(native,review.width,review.height,Number(nativeZoom.value))}}
  nativeZoom.onchange=()=>{if(review)imageSize(native,review.width,review.height,Number(nativeZoom.value))}
  input.onchange=reset;rectangular.onchange=reset;name.oninput=sync
  async function inspect(){
    reset()
    const f=input.files?.[0];if(!f)return
    if(f.size>9000000)throw Error(t('Reference image exceeds 9 MB'))
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reader.onabort=()=>reject(Error(t('Could not read the reference image')));reader.readAsDataURL(f)})
    if(!alive()||input.files?.[0]!==f)return
    const data=dataUrl.split(',')[1], {result:r,version}=await api('pixel_refinement.grid_inspect',{data,expectedVersion:getVersion(),...(rectangular.checked?{includeRectangular:true}:{})})
    if(!alive()||input.files?.[0]!==f)return
    inspection={...r,version};fileData=data
    original.src=dataUrl;imageSize(original,r.width,r.height,Number(zoom.value));pictures.hidden=false;nativeFigure.hidden=true
    dimensions.textContent=t('Input: {width} × {height} px',{width:r.width,height:r.height})
    status.textContent=t(r.status==='candidate'?'An exact grid candidate was found. Select and inspect it.':r.status==='ambiguous'?'Several exact grids are possible. Choose one manually.':'No reliable exact grid was found. No image will be changed.')
    hint.textContent=t(({'empty-image':'Image is entirely transparent.','insufficient-two-axis-evidence':'Not enough color transitions on both axes.','no-exact-grid':'Pixel blocks do not share one exact grid.','one-exact-grid':'All visible blocks match one exact scale.','multiple-exact-grid-scales':'Several scales reconstruct the same source exactly.'})[r.reason]??'')
    evidence.textContent=t('Visible pixels: {visible}. Partial alpha: {partial}. Distinct colors: {colors}.',{visible:r.evidence?.visiblePixels??0,partial:r.evidence?.partialAlphaPixels??0,colors:r.evidence?.visibleColors??0})
    if(rectangular.checked&&r.candidates?.some(c=>c.scaleY!==undefined))hint.textContent=t('Different X and Y factors reconstruct this raster exactly, but do not prove its intended aspect ratio. Choose only if the source was stretched.')
    if(!r.candidates?.length||r.status==='abstain')return
    choices.hidden=false;choices.append(el('legend','Select an explicit pixel grid'))
    for(const [i,c]of r.candidates.entries()){
      const row=el('label'),control=Object.assign(el('input'),{type:'radio',name:'grid-choice',value:String(i)})
      const label=el('span')
      label.textContent=c.scaleY===undefined?t('{scale}× grid · {width} × {height} px · offset {x}, {y}',{scale:c.scale,width:c.nativeWidth,height:c.nativeHeight,x:c.phaseX,y:c.phaseY}):t('X {scaleX}× / Y {scaleY}× grid · {width} × {height} px · offset {x}, {y}',{scaleX:c.scale,scaleY:c.scaleY,width:c.nativeWidth,height:c.nativeHeight,x:c.phaseX,y:c.phaseY})
      const crop=el('small');crop.textContent=t('Crop: {x}, {y} · {width} × {height} px · transparent padding removed: {pixels} px',{...c.crop,pixels:c.transparentPadding?.discardedPixels??0})
      const detail=el('span');detail.append(label,crop);row.append(control,detail);choices.append(row)
      control.onchange=()=>{chosen=c;clearReview();status.textContent=t('Grid selected. Preview is required before saving.')}
    }
  }
  async function reviewGrid(){
    if(!inspection||!chosen||!fileData)return
    clearReview()
    if(getVersion()!==inspection.version)throw Error(t('Project changed; inspect the grid again.'))
    const req={data:fileData,candidate:chosen,expectedVersion:inspection.version}
    const {result:r,version}=await api('pixel_refinement.grid_preview',req)
    if(!alive())return
    if(version!==inspection.version||getVersion()!==version)throw Error(t('Project changed; inspect the grid again.'))
    if(!r.canonicalReconstructionExact)throw Error(t('The grid was not recovered exactly.'))
    native.src='data:image/png;base64,'+r.data;imageSize(native,r.width,r.height,Number(nativeZoom.value));nativeFigure.hidden=false
    metrics.textContent=t('Recovered: {width} × {height} px. Exact block recovery; no palette snapping.',{width:r.width,height:r.height})
    if(chosen.scaleY!==undefined)metrics.textContent+=' '+t('Reviewed rectangular blocks; output uses square native pixels.')
    if(r.paletteLocked&&r.outsideProjectPalettePixels)metrics.textContent+=' '+t('Locked palette: {count} pixels outside palette will be preserved.',{count:r.outsideProjectPalettePixels})
    review={...req,width:r.width,height:r.height,fingerprint:r.fingerprint,expectedVersion:version}
    status.textContent=t('Review the original and native pixels. Saving creates a separate editable copy.')
  }
  async function save(){
    if(!review)return
    if(getVersion()!==review.expectedVersion)throw Error(t('Project changed; inspect the grid again.'))
    const {width,height,...args}=review
    await change('pixel_refinement.grid_create_copy',{...args,name:name.value.trim()},true)
    if(dialog.open)dialog.close()
  }
  
  body.append(field('Reference PNG or JPEG file',input),field('Asset name',name),field('Inspect stretched X/Y pixel grids',rectangular),scan,status,dimensions,hint,evidence,choices,field('Pixel comparison zoom',zoom),field('Native preview zoom',nativeZoom),pictures,metrics,preview,apply)
  const header=el('div');header.className='modular-header';header.append(el('h2','Recover native pixel grid'),close)
  dialog.append(header,el('p','Recover only exact repeated pixel grids. This does not generate new art, smooth edges or recolor the source. A preview never changes the project.'),body)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();sync()
}
