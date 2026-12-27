import {t as translate,errorText} from './i18n.js'

export function openPixelDiagnostics({asset,api,change,getVersion,sameProject,sameTarget=()=>false,t=translate}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const dialog=el('dialog'),body=el('section'),status=el('p'),info=el('p'),legend=el('div'),counts=el('div'),reviewInfo=el('p'),selectedInfo=el('p'),sourceInfo=el('p')
  dialog.className='modular-dialog pixel-refinement-dialog pixel-diagnostics-dialog';dialog.setAttribute('aria-label',t('Inspect pixel defects'));body.className='modular-work';status.setAttribute('role','status')
  const field=(key,control)=>{const label=el('label',key);label.className='control';control.setAttribute('aria-label',t(key));label.append(control);return label}
  const input=Object.assign(el('input'),{type:'file',accept:'.png,.jpg,.jpeg,image/png,image/jpeg'})
  const threshold=Object.assign(el('input'),{type:'number',min:1,max:16,step:1,value:4,required:true})
  const name=Object.assign(el('input'),{type:'text',maxLength:96,value:t('Reviewed pixel cleanup'),required:true})
  const action=el('select');for(const [v,k] of [['remove-partial','Remove selected partial-alpha pixels'],['make-opaque','Make selected partial-alpha pixels opaque'],['remove-isolated','Remove selected isolated pixels (8-neighbor)']])action.append(new Option(t(k),v))
  const zoom=el('select');for(const z of [1,2,4,8])zoom.append(new Option(z+'×',String(z)));zoom.value='4'
  const x=Object.assign(el('input'),{type:'number',min:0,max:0,step:1,value:0,required:true})
  const y=Object.assign(el('input'),{type:'number',min:0,max:0,step:1,value:0,required:true})
  const before=el('img'),marked=el('img'),after=el('img'),pictures=el('div'),selectionMarks=el('div')
  pictures.className='refinement-pictures';pictures.hidden=true
  before.alt=t('Original inspected image');marked.alt=t('Native pixel diagnostic marks');after.alt=t('Reviewed pixel cleanup result')
  selectionMarks.className='diagnostic-selection-marks'
  function figure(img,key,isMarked=false){const f=el('figure'),scroll=el('div'),canvas=el('div');scroll.className='refinement-image-scroll';canvas.className='diagnostic-native';canvas.append(img);if(isMarked)canvas.append(selectionMarks);scroll.append(canvas);f.append(el('figcaption',key),scroll);return {figure:f,canvas}}
  const b=figure(before,'Original inspected image'),m=figure(marked,'Native pixel diagnostic marks',true),a=figure(after,'Reviewed pixel cleanup result');pictures.append(b.figure,m.figure,a.figure)
  const actions=el('div'),coords=el('div'),review=el('div');actions.className='modular-part-actions';coords.className='modular-fields';review.className='modular-work';review.hidden=true
  const names={visible:'Visible pixels',transparentRgb:'Hidden RGB pixels',partialAlpha:'Partial alpha',isolated4:'Small 4-connected component (diagnostic only)',isolated8:'Small 8-connected component',opaqueBlend:'Possible blended opaque edge (diagnostic only)',mixel:'Possible mixed pixel grid (diagnostic only)',protected:'Protected pixel',protectedComponent:'Protected connected component'}
  let busy=false,inspected=null,fileData=null,selected=new Set(),protectedSet=new Set(),approved=null,sourceVersion=null,currentSource=false
  const layer=asset?.layers?.[0]
  const canUseAsset=Boolean(asset&&asset.frames?.length===1&&asset.layers?.length===1&&asset.width<=2048&&asset.height<=2048&&layer.visible&&layer.opacity===1&&layer.blend==='normal'&&!layer.x&&!layer.y&&!layer.mask&&!layer.hasMask&&!layer.vector&&!layer.attachment&&!layer.hasNativeContour&&!asset.skeleton&&!asset.rigs?.length&&!asset.grid&&!asset.atlasId&&!asset.tileset&&!asset.sceneStage&&!asset.terrainPath&&!asset.styleFamily&&!asset.directionSet&&!asset.direction&&!asset.buildingConstruction&&!asset.modularComponent&&!asset.materialMaskCount&&!Object.keys(asset.frames[0].overrides??{}).length)
  const currentKind=()=>action.value==='remove-isolated'?'isolated8':'partialAlpha'
  const alive=()=>dialog.open&&sameProject()
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.onclick=fn;return n}
  function updateButtons(){scan.disabled=busy||(!input.files?.length&&!fileData);useAsset.disabled=busy||!canUseAsset;preview.disabled=busy||!inspected||!selected.size;apply.disabled=busy||!approved||!name.value.trim();toggle.disabled=busy||!inspected;protect.disabled=busy||!inspected;clear.disabled=busy||!selected.size}
  function clearReview(){approved=null;a.figure.hidden=true;after.removeAttribute('src');reviewInfo.textContent='';updateButtons()}
  function marks(){
    selectionMarks.replaceChildren()
    if(inspected){
      const frag=document.createDocumentFragment()
      for(const i of selected){const n=el('span');n.style.left=((i%inspected.width)/inspected.width*100)+'%';n.style.top=(Math.floor(i/inspected.width)/inspected.height*100)+'%';n.style.width=(100/inspected.width)+'%';n.style.height=(100/inspected.height)+'%';frag.append(n)}
      selectionMarks.append(frag)
    }
    selectedInfo.textContent=t('{selected} selected candidate pixels · {protected} protected pixels',{selected:selected.size,protected:inspected?.counts?.protected?.total??protectedSet.size});updateButtons()
  }
  function invalid(){selected.clear();clearReview();marks()}
  function reset(){inspected=null;fileData=null;currentSource=false;sourceVersion=null;sourceInfo.textContent='';protectedSet.clear();invalid();review.hidden=true;pictures.hidden=true;legend.replaceChildren();counts.replaceChildren();info.textContent='';status.textContent=''}
  async function run(fn){if(busy)return;if(!sameProject()){status.textContent=t('Project changed; reopen pixel diagnostics.');return}
    busy=true;body.inert=true;dialog.setAttribute('aria-busy','true');updateButtons()
    try{await fn()}catch(e){if(dialog.open){clearReview();status.textContent=errorText(e)}}
    finally{busy=false;body.inert=false;dialog.removeAttribute('aria-busy');updateButtons()}
  }
  function setSizes(){if(!inspected)return;for(const item of [b,m,a]){item.canvas.style.width=inspected.width*Number(zoom.value)+'px';item.canvas.style.height=inspected.height*Number(zoom.value)+'px'}}
  zoom.onchange=setSizes;input.onchange=reset;threshold.oninput=()=>{inspected=null;invalid();review.hidden=true;pictures.hidden=true;legend.replaceChildren();counts.replaceChildren();info.textContent='';status.textContent=t('Inspect again after changing the component threshold.')};action.onchange=invalid;name.oninput=updateButtons
  async function readImage(){const f=input.files?.[0];if(!f)return;if(f.size>9_000_000)throw Error(t('Reference image exceeds 9 MB'))
    const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reader.onabort=()=>reject(Error(t('Could not read the reference image')));reader.readAsDataURL(f)})
    if(!alive()||input.files?.[0]!==f)return
    fileData=url.split(',')[1];before.src=url;sourceInfo.textContent=t('Selected file: {name}',{name:f.name})
  }
  async function inspect(){
    invalid();if(!threshold.reportValidity())return;if(!fileData)await readImage();if(!fileData||!alive())return
    if(currentSource&&(!sameTarget()||getVersion()!==sourceVersion))throw Error(t('Current asset changed; load its native pixels again.'))
    const {result:r,version}=await api('pixel_refinement.diagnostic_inspect',{data:fileData,...(currentSource?{sourceAssetId:asset.id}:{}),smallComponentMax:Number(threshold.value),protectedIndices:[...protectedSet],candidateLimit:4096,expectedVersion:getVersion()})
    if(!alive())return
    inspected={...r,version};x.max=r.width-1;y.max=r.height-1
    marked.src='data:image/png;base64,'+r.data;pictures.hidden=false;review.hidden=false;a.figure.hidden=true;setSizes()
    info.textContent=t('{width} × {height} px · Grid: {grid}',{width:r.width,height:r.height,grid:t(({'mixed-grid-candidate':'Possible mixed grid','local-grid-candidate':'Possible local grid',abstain:'No grid evidence'})[r.grid.status]??r.grid.status)})
    legend.replaceChildren();counts.replaceChildren()
    for(const [kind,color]of Object.entries(r.legend??{})){const item=el('span');item.textContent=t(names[kind]??kind);item.style.setProperty('--marker',color);legend.append(item)}
    for(const [kind,row]of Object.entries(r.counts??{})){const line=el('p');line.textContent=t(names[kind]??kind)+': '+(typeof row==='number'?String(row):['partialAlpha','isolated8'].includes(kind)?t('{total} marked, {editable} eligible',{total:row.total,editable:row.editable}):t('{total} marked',{total:row.total}));if(r.candidateIndicesTruncated?.[kind])line.append(' · '+t('Candidate list limited to 4096 pixels.'));counts.append(line)}
    marks();status.textContent=t('Marks are candidates, not proven mistakes. Choose an action and individual pixels; no automatic cleanup.')
  }
  function coordinate(){if(!x.reportValidity()||!y.reportValidity())return null;return Number(y.value)*inspected.width+Number(x.value)}
  function toggleIndex(i){if(!inspected||i===null||busy)return
    if(!(inspected.candidateIndices[currentKind()]??[]).includes(i)){status.textContent=t('This pixel is not an editable listed candidate for the selected action.');return}
    if(selected.has(i))selected.delete(i);else if(selected.size<4096)selected.add(i)
    clearReview();marks()
  }
  function pickAt(e){if(!inspected||busy)return;const box=marked.getBoundingClientRect(),u=Math.floor((e.clientX-box.left)*inspected.width/box.width),v=Math.floor((e.clientY-box.top)*inspected.height/box.height);if(u<0||v<0||u>=inspected.width||v>=inspected.height)return;x.value=u;y.value=v;toggleIndex(v*inspected.width+u)}
  marked.onclick=pickAt
  const scan=button('Inspect diagnostic marks',()=>void run(inspect))
  const useAsset=button('Use current native asset',()=>void run(async()=>{
    if(!canUseAsset||!sameTarget())throw Error(t('Choose a standalone static single-layer raster asset.'))
    reset();input.value=''
    const expectedVersion=getVersion(),{result:r,version}=await api('render.preview',{assetId:asset.id,frame:0,expectedVersion})
    if(!alive()||!sameTarget())return
    if(version!==expectedVersion||getVersion()!==version)throw Error(t('Current asset changed; load its native pixels again.'))
    currentSource=true;sourceVersion=version;fileData=r.data;before.src='data:image/png;base64,'+r.data
    sourceInfo.textContent=t('Current native asset: {name}',{name:asset.name})+(asset.protectedRegionCount?' · '+t('Saved protection is enforced and retained in the copy.'):'');await inspect()
  }))
  const toggle=button('Toggle selected candidate',()=>toggleIndex(coordinate()))
  const protect=button('Toggle protection at coordinate',()=>void run(async()=>{if(!inspected)return;const i=coordinate();if(i===null)return;if(protectedSet.has(i))protectedSet.delete(i);else{if(protectedSet.size>=4096)throw Error(t('Protection is limited to 4096 pixels.'));protectedSet.add(i)}await inspect()}))
  const clear=button('Clear selected pixels',invalid)
  const preview=button('Preview selected cleanup',()=>void run(async()=>{
    if(!inspected||!selected.size)return
    if(getVersion()!==inspected.version)throw Error(t('Project changed; inspect the pixels again.'))
    clearReview()
    if(currentSource&&(!sameTarget()||getVersion()!==sourceVersion))throw Error(t('Current asset changed; load its native pixels again.'))
    const args={data:fileData,...(currentSource?{sourceAssetId:asset.id}:{}),smallComponentMax:Number(threshold.value),protectedIndices:[...protectedSet],action:action.value,indices:[...selected],expectedVersion:inspected.version}
    const {result:r,version}=await api('pixel_refinement.diagnostic_preview',args)
    if(!alive())return;if(version!==getVersion())throw Error(t('Project changed; inspect the pixels again.'))
    after.src='data:image/png;base64,'+r.data;a.figure.hidden=false;setSizes()
    reviewInfo.textContent=t('{count} explicitly selected pixels changed. All unselected pixels are preserved.',{count:r.changedPixels})
    approved={...args,expectedVersion:version,fingerprint:r.fingerprint};status.textContent=t('Review the result. Saving creates a separate editable copy.');updateButtons()
  }))
  const apply=button('Save reviewed pixel cleanup copy',()=>void run(async()=>{if(!approved||!name.reportValidity())return
    if(getVersion()!==approved.expectedVersion)throw Error(t('Project changed; inspect the pixels again.'))
    if(currentSource&&!sameTarget())throw Error(t('Current asset changed; load its native pixels again.'))
    await change('pixel_refinement.diagnostic_create_copy',{...approved,name:name.value.trim()},true);if(dialog.open)dialog.close()
  }));apply.className='primary'
  coords.append(field('Native X coordinate',x),field('Native Y coordinate',y),toggle,protect)
  actions.append(clear,preview,apply)
  legend.className='diagnostic-legend';counts.className='diagnostic-counts';selectionMarks.setAttribute('aria-hidden','true')
  review.append(field('Pixel cleanup action',action),coords,selectedInfo,actions,reviewInfo)
  const header=el('div');header.className='modular-header';header.append(el('h2','Inspect pixel defects'),button('Close',()=>dialog.close()))
  body.append(field('Reference PNG or JPEG file',input),useAsset,sourceInfo,el('p','Current asset input supports standalone static single-layer raster artwork without saved masks or links. A reviewed copy preserves its static canvas, anchor, pivot and collision metadata.'),field('Small component maximum pixels',threshold),field('Asset name',name),scan,status,info,legend,counts,field('Pixel comparison zoom',zoom),pictures,review)
  dialog.append(header,el('p','Find partial alpha, isolated components, possible mixed grids and blended edges. Only explicit partial-alpha and 8-connected candidate selections can change pixels; other marks are diagnostic only.'),body)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();updateButtons()
}
