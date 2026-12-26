import {t as translate} from './i18n.js'
import {supportsMaterialCourses} from './material-courses-panel.js'

export const supportsMaterialBrushStudio=(a,l)=>supportsMaterialCourses(a,l)&&!a.atlasId&&!a.layers.some(v=>v.vector||v.attachment)
const rgb=v=>/^#[0-9a-f]{6}$/i.test(v)
const parseColors=value=>[...new Set(value.split(/[\s,;]+/).filter(Boolean).map(c=>c.toLowerCase()))]
const sourceLayer=(a,l)=>Boolean(a&&l&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.grid&&!a.tileset&&!a.sceneStage&&!l.vector&&!l.hasMask&&!l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!l.x&&!l.y&&!Object.keys(a.frames[0].overrides?.[l.id]??{}).length)

export function openMaterialBrushStudio({asset,layer,assets,api,change,getVersion,sameTarget,getAssets=()=>assets,restoreTarget=()=>{},style,initialStep,t=translate}){
 if(!supportsMaterialBrushStudio(asset,layer))return
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);return n}
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
 const field=(label,node)=>{const n=el('label',label);n.className='control';node.setAttribute('aria-label',t(label));n.append(node);return n}
 const num=(v,min,max)=>Object.assign(el('input'),{type:'number',value:v,min,max,required:true,step:1})
 const select=(pairs,value)=>{const n=el('select');n.append(...pairs.map(([v,label])=>new Option(t(label),v)));if(value!==undefined)n.value=String(value);return n}
 const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
 const toggle=(label,n)=>{const row=el('label');row.className='toggle';row.append(n,document.createTextNode(t(label)));return row}
 const txt=v=>Object.assign(el('input'),{type:'text',value:v,maxLength:256})
 const dialog=el('dialog'),work=el('section'),status=el('p'),maskStep=el('section'),brushStep=el('section'),reliefStep=el('section')
 dialog.className='modular-dialog material-brush-dialog';dialog.setAttribute('aria-label',t('Material brush studio'))
 work.className='modular-work';status.setAttribute('role','status');status.className='modular-status'
 maskStep.className=brushStep.className=reliefStep.className='modular-work'
 let version=getVersion(),busy=false,maskReview=null,brushReview=null,activeSelection=Boolean(asset.hasSelection),masks=[],seeds=[],points=[],presets=[],activePreset=null,maskUpdateReview=null,reliefReview=null
 const verify=()=>{if(!sameTarget()||getVersion()!==version)throw Error(t('Project changed; reopen Material brush studio.'))}
 const safe=async (fn,feedback=status)=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){feedback.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
 const dirtyBrush=()=>{brushReview=null;applyBrush.disabled=true;brushPictures.replaceChildren();status.textContent=''}
 const dirtyMask=()=>{maskReview=null;saveMask.disabled=true;maskPictures.replaceChildren();status.textContent='';invalidateRefinement();dirtyBrush();invalidateRelief()}
 function nativeView(onClick,alt,viewClass='material-native-image'){
   const outer=el('div'),inner=el('div'),img=el('img'),guides=el('div')
   outer.className='material-native-viewport';inner.className=viewClass;guides.className='material-native-guides'
   img.alt=t(alt);inner.append(img,guides);outer.append(inner)
   let w=1,h=1,z=1
   const resize=()=>{inner.style.width=w*z+'px';inner.style.height=h*z+'px'}
   inner.onclick=e=>{if(busy||!onClick)return;const b=inner.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*w/b.width),y=Math.floor((e.clientY-b.top)*h/b.height);if(x>=0&&x<w&&y>=0&&y<h)onClick(x,y)}
   return {outer,inner,img,guides,set(data,width,height,zoom){img.src='data:image/png;base64,'+data;w=width;h=height;z=zoom;resize()},zoom(value){z=value;resize()},mark(list){
     guides.replaceChildren(...list.map(([x,y],i)=>{const n=el('span',String(i+1));n.className='material-point';n.style.left=((x+.5)/w*100)+'%';n.style.top=((y+.5)/h*100)+'%';return n}))
   },rect(r){guides.replaceChildren();const n=el('span');n.className='material-crop';Object.assign(n.style,{left:r.x/w*100+'%',top:r.y/h*100+'%',width:r.width/w*100+'%',height:r.height/h*100+'%'});guides.append(n)}}
 }
 const chooseZoom=(label,view,width,height)=>{const z=select([['1','1×'],['2','2×'],['4','4×'],['8','8×']],Math.max(width,height)<=64?4:Math.max(width,height)<=128?2:1);z.onchange=()=>view.zoom(Number(z.value));return {z,field:field(label,z)}}
 const chooseMaskColors=Object.assign(el('textarea'),{rows:3,maxLength:4096,spellcheck:false}),maskName=txt(t('Material area')),seedToggle=Object.assign(el('input'),{type:'checkbox',checked:true}),combine=select([['replace','Replace current selection'],['add','Add to current selection'],['subtract','Subtract from selection'],['intersect','Intersect with selection']],'replace')
 maskName.maxLength=64;chooseMaskColors.style.cssText='width:100%;min-height:64px;resize:vertical;font-family:monospace'
 const maskColorHelp=el('p','Up to 256 exact mask colors. Paste HEX values separated by spaces, commas or new lines. Stamp and relief colors remain separate (up to 16).');maskColorHelp.id='material-mask-color-help';maskColorHelp.className='muted';chooseMaskColors.setAttribute('aria-describedby',maskColorHelp.id)
 function seedBrushColors(){const colors=parseColors(chooseMaskColors.value);if(colors.length<=16&&colors.every(rgb))brushColors.value=colors.join(', ')}
 const maskLayerList=el('div');maskLayerList.className='modular-layers'
 const topmost=Object.assign(el('input'),{type:'checkbox',checked:false})
 const ownershipHelp=el('p','Include pixels owned by the topmost selected layer even when the same color is underneath. Covered, blended and protected pixels are excluded. This does not identify materials.');ownershipHelp.id='material-mask-ownership-help';ownershipHelp.className='muted'
 topmost.setAttribute('aria-describedby',ownershipHelp.id)
 const ownershipRow=toggle('Use topmost layer ownership',topmost),ownershipOptions=el('div')
 ownershipOptions.hidden=asset.layers.filter(l=>l.visible).length<2;ownershipOptions.append(ownershipRow,ownershipHelp)
 for(const l of asset.layers.filter(l=>sourceLayer(asset,l))){
   const box=Object.assign(el('input'),{type:'checkbox',value:l.id,checked:l.id===layer.id});box.setAttribute('aria-label',l.name);maskLayerList.append(toggle(l.name,box))
 }
 const maskView=nativeView((x,y)=>{
   try{
     const ctx=sampleCanvas.getContext('2d',{willReadFrequently:true}),d=ctx.getImageData(x,y,1,1).data
     if(d[3]!==255){status.textContent=t('Choose an opaque material pixel.');return}
     const color='#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('')
     const values=parseColors(chooseMaskColors.value);if(!values.includes(color))values.push(color)
     if(values.length>256){status.textContent=t('Choose 1–256 exact mask colors.');return}
     chooseMaskColors.value=values.join(', ');seedBrushColors()
     if(seedToggle.checked&&!seeds.some(([a,b])=>a===x&&b===y)){if(seeds.length>=16){status.textContent=t('Choose up to 16 seed pixels.');return}seeds.push([x,y])}
     dirtyMask();maskView.mark(seeds);seedInfo.textContent=t('Seed pixels: {count}.',{count:seeds.length})
   }catch(e){status.textContent=t(e.message??String(e))}
 },'Visible material source')
 const sampleCanvas=document.createElement('canvas');sampleCanvas.width=asset.width;sampleCanvas.height=asset.height
 const maskZoom=chooseZoom('Source preview zoom',maskView,asset.width,asset.height)
 const seedInfo=el('p');seedInfo.className='muted'
 const maskPictures=el('div'),brushPictures=el('div');maskPictures.className=brushPictures.className='modular-pictures'
 const savedSelect=select([['','Choose saved material mask']],'')
 const selectionInfo=el('p');selectionInfo.className='muted'
 const updateSelectionInfo=()=>{selectionInfo.textContent=t(activeSelection?'Canvas selection is active. Review or apply a stamp below.':'No canvas selection is active. Preview, save and activate a material mask first.');previewBrush.disabled=!activeSelection;updateReliefControls()}
 function showPicture(holder,data,label,w,h,scale=1){
   const fig=el('figure'),img=el('img');img.src='data:image/png;base64,'+data;img.alt=t(label);img.style.width=w*scale+'px';img.style.height=h*scale+'px';fig.append(img,el('figcaption',t(label)));holder.append(fig);return img
 }
 const previewMask=button('Preview material mask',()=>safe(async()=>{
   dirtyMask();verify();const colors=parseColors(chooseMaskColors.value)
   if(!colors.length||colors.length>256||colors.some(c=>!rgb(c)))throw Error(t('Choose 1–256 exact mask colors.'))
   const layerIds=[...maskLayerList.querySelectorAll('input:checked')].map(n=>n.value)
   if(!layerIds.length||layerIds.length>8)throw Error(t('Choose 1–8 visible material layers.'))
   if(seedToggle.checked&&!seeds.length)throw Error(t('Click at least one seed pixel, or turn off connected seeds.'))
   const args={assetId:asset.id,layerIds,colors,...(seedToggle.checked?{seeds:structuredClone(seeds)}:{}),combine:combine.value,...(topmost.checked&&!ownershipOptions.hidden?{ownership:'topmost'}:{})}
   const r=await api('material_masks.preview',{...args,expectedVersion:version});verify();if(!dialog.open)return
   showPicture(maskPictures,r.result.data,'Material mask overlay',asset.width,asset.height,Math.max(asset.width,asset.height)<=64?3:1)
   maskReview=r.result.selectedPixels>0?{...args,fingerprint:r.result.fingerprint,expectedVersion:r.version}:null;saveMask.disabled=!maskReview
   status.textContent=t('Selected: {selected}. Candidate: {candidate}. Protected: {protected}.',{selected:r.result.selectedPixels,candidate:r.result.candidatePixels,protected:r.result.protectedPixels})
 }))
 async function refreshMasks(selectedId){
   const r=await api('material_masks.list',{assetId:asset.id});verify();masks=r.result.masks??[]
   savedSelect.replaceChildren(new Option(t('Choose saved material mask'),''),...masks.map(m=>new Option(m.name+' · '+m.pixels+' px',m.id)))
   if(selectedId&&masks.some(m=>m.id===selectedId))savedSelect.value=selectedId
   activateMask.disabled=!savedSelect.value;removeMask.disabled=!savedSelect.value;syncRefinementControls();refreshPlaneMasks()
 }
 const saveMask=button('Save reviewed mask',()=>safe(async()=>{
   if(!maskReview)return;verify();if(!maskName.value.trim())throw Error(t('Enter a material mask name.'))
   const args={...maskReview,name:maskName.value.trim()};const result=await change('material_masks.save',args);version=getVersion();maskReview=null;saveMask.disabled=true
   await refreshMasks(result.maskId??result.mask?.id??result.id);status.textContent=t('Material mask saved. Activate it to use as the editable canvas selection.')
 }));saveMask.className='primary';saveMask.disabled=true
 const activateMask=button('Activate mask selection',()=>safe(async()=>{
   verify();if(!savedSelect.value)return
   await change('material_masks.activate',{assetId:asset.id,maskId:savedSelect.value,expectedVersion:version});version=getVersion();activeSelection=true;dirtyMask();updateSelectionInfo();syncRefinementControls();if(refineDetails.open)await readRefinement(false);status.textContent=t('Material mask is active as the editable canvas selection.')
 }));activateMask.disabled=true
 const removeMask=button('Remove saved mask',()=>safe(async()=>{
   verify();if(!savedSelect.value)return
   await change('material_masks.remove',{assetId:asset.id,maskId:savedSelect.value,expectedVersion:version});version=getVersion();dirtyMask();await refreshMasks();status.textContent=t('Saved material mask removed.')
 }));removeMask.disabled=true
 savedSelect.onchange=()=>{activateMask.disabled=removeMask.disabled=!savedSelect.value;invalidateRefinement();syncRefinementControls();if(refineDetails.open&&activeSelection&&savedSelect.value)safe(()=>readRefinement(false),refineStatus)}
 const clearSeeds=button('Clear seed pixels',()=>{seeds=[];maskView.mark([]);seedInfo.textContent=t('Seed pixels: {count}.',{count:0});dirtyMask()})
 for(const node of [chooseMaskColors,seedToggle,combine,maskLayerList,topmost]){node.addEventListener('input',dirtyMask);node.addEventListener('change',dirtyMask)}
 chooseMaskColors.addEventListener('change',()=>{seedBrushColors();dirtyBrush()})
 seedToggle.addEventListener('change',()=>{maskView.mark(seedToggle.checked?seeds:[]);seedInfo.textContent=t('Seed pixels: {count}.',{count:seedToggle.checked?seeds.length:0})})
 const refineDetails=el('details'),refineStatus=el('p'),refineLegend=el('p')
 refineStatus.setAttribute('role','status');refineStatus.className='muted'
 refineLegend.className='muted';refineLegend.textContent=t('Teal added · Orange removed · Muted retained · Violet protected and unchanged.')
 const refineMode=select([['add','Add selection pixels'],['subtract','Subtract selection pixels']],'subtract')
 const refineView=nativeView(null,'Named material mask delta overlay','material-native-refine-image'),refineZoom=chooseZoom('Mask refinement zoom',refineView,asset.width,asset.height)
 refineView.inner.style.touchAction='none'
 let refineDrag=null
 function invalidateRefinement(){maskUpdateReview=null;refineApply.disabled=true;refineStatus.textContent=''}
 function syncRefinementControls(){
   const enabled=activeSelection&&Boolean(savedSelect.value)
   refinePreview.disabled=!enabled;refineMode.disabled=!enabled;refineView.inner.style.cursor=enabled?'crosshair':'default'
   if(!enabled){maskUpdateReview=null;refineApply.disabled=true;refineStatus.textContent=t('Choose a saved mask and activate or create a canvas selection first.')}
 }
 async function readRefinement(review){
   invalidateRefinement();verify();if(!savedSelect.value||!activeSelection){syncRefinementControls();return}
   const request={assetId:asset.id,maskId:savedSelect.value,expectedVersion:version}
   const {result,version:reviewedVersion}=await api('material_masks.update_preview',request);verify();if(!dialog.open)return
   refineView.set(result.data,asset.width,asset.height,Number(refineZoom.z.value));refineView.mark([])
   refineStatus.textContent=t('Added: {added}. Removed: {removed}. Retained: {retained}. Protected differences: {blocked}.',{added:result.addedPixels,removed:result.removedPixels,retained:result.retainedPixels,blocked:result.blockedPixels})
   if(review&&result.addedPixels+result.removedPixels>0){maskUpdateReview={...request,expectedVersion:reviewedVersion,fingerprint:result.fingerprint};refineApply.disabled=false}
 }
 const refinePreview=button('Preview saved mask update',()=>safe(()=>readRefinement(true),refineStatus))
 const refineApply=button('Apply saved mask update',()=>safe(async()=>{
   if(!maskUpdateReview)return;verify();const args=maskUpdateReview;const id=args.maskId;invalidateRefinement()
   await change('material_masks.update_apply',args);version=getVersion();dirtyMask();await refreshMasks(id);await readRefinement(false)
   refineStatus.textContent=t('Saved mask updated. Active selection and artwork remain unchanged.')
 },refineStatus));refineApply.className='primary';refineApply.disabled=true
 function refinePoint(e){const b=refineView.inner.getBoundingClientRect();return [Math.max(0,Math.min(asset.width-1,Math.floor((e.clientX-b.left)*asset.width/b.width))),Math.max(0,Math.min(asset.height-1,Math.floor((e.clientY-b.top)*asset.height/b.height)))]}
 refineView.inner.onpointerdown=e=>{
   if(busy||!activeSelection||!savedSelect.value||e.button!==0)return
   e.preventDefault();refineView.inner.setPointerCapture(e.pointerId);refineDrag={pointerId:e.pointerId,points:[refinePoint(e)],mode:refineMode.value};refineView.mark(refineDrag.points)
 }
 refineView.inner.onpointermove=e=>{
   if(!refineDrag||refineDrag.pointerId!==e.pointerId)return
   const point=refinePoint(e),last=refineDrag.points.at(-1);if(last[0]===point[0]&&last[1]===point[1])return
   if(refineDrag.points.length<8192){refineDrag.points.push(point);refineView.mark(refineDrag.points.slice(-64))}
 }
 function endRefine(e,cancel=false){
   if(!refineDrag||refineDrag.pointerId!==e.pointerId)return
   const stroke=refineDrag;refineDrag=null;if(refineView.inner.hasPointerCapture(e.pointerId))refineView.inner.releasePointerCapture(e.pointerId);refineView.mark([])
   if(cancel)return
   safe(async()=>{verify();await change('selection.paint_mask',{assetId:asset.id,mode:stroke.mode,points:stroke.points,expectedVersion:version});version=getVersion();dirtyMask();await readRefinement(false)},refineStatus)
 }
 refineView.inner.onpointerup=e=>endRefine(e);refineView.inner.onpointercancel=e=>endRefine(e,true)
 const refineActions=el('div');refineActions.className='modular-part-actions';refineActions.append(refinePreview,refineApply)
 refineDetails.append(el('summary','Refine or update saved mask'),el('p','Activate the named mask, then paint add/subtract strokes on the current editable selection. Each stroke has one Undo. Preview and apply to update only the saved mask; the artwork is never painted.'),field('Mask refinement mode',refineMode),refineZoom.field,refineView.outer,refineLegend,refineActions,refineStatus)
 refineDetails.ontoggle=()=>{if(refineDetails.open){syncRefinementControls();if(activeSelection&&savedSelect.value)safe(()=>readRefinement(false),refineStatus)}}
 let sourceOptions=assets.filter(a=>a.layers.some(l=>sourceLayer(a,l)))
 const stampAsset=select(sourceOptions.map(a=>[a.id,a.name]),sourceOptions.find(a=>a.id!==asset.id)?.id??asset.id),stampLayer=select([])
 const sx=num(0,0,255),sy=num(0,0,255),sw=num(8,1,32),sh=num(8,1,32)
 const spacing=num(6,1,64),rotation=select([['0','0°'],['90','90°'],['180','180°'],['270','270°']],'0'),variation=select([['fixed','Fixed orientation'],['mirror-x','Horizontal mirror variation'],['mirror-xy','Both-axis mirror variation']],'fixed'),seed=num(0,0,2147483647),margin=num(1,0,3),brushColors=txt('')
 const sourceStamp=nativeView((x,y)=>{detachPreset();sx.value=x;sy.value=y;syncRect();dirtyBrush()},'Native stamp source')
 const stampZoom=chooseZoom('Stamp source zoom',sourceStamp,32,32)
 const targetView=nativeView((x,y)=>{if(points.length>=256){status.textContent=t('The stamp path has too many points.');return}const prev=points.at(-1);if(prev?.[0]===x&&prev?.[1]===y)return;points.push([x,y]);targetView.mark(points);pathInfo.textContent=t('Path points: {count}.',{count:points.length});dirtyBrush()},'Material brush target')
 const targetZoom=chooseZoom('Target preview zoom',targetView,asset.width,asset.height)
 const pathInfo=el('p');pathInfo.className='muted'
 const rect=()=>({x:sx.valueAsNumber,y:sy.valueAsNumber,width:sw.valueAsNumber,height:sh.valueAsNumber})
 const sourceAsset=()=>sourceOptions.find(a=>a.id===stampAsset.value)
 function syncRect(){
   const a=sourceAsset();if(!a)return
   sx.max=a.width-1;sy.max=a.height-1;sw.max=Math.min(32,a.width-sx.valueAsNumber);sh.max=Math.min(32,a.height-sy.valueAsNumber)
   if(sw.valueAsNumber>Number(sw.max))sw.value=sw.max;if(sh.valueAsNumber>Number(sh.max))sh.value=sh.max
   if([sx,sy,sw,sh].every(n=>n.checkValidity()))sourceStamp.rect(rect())
 }
 async function loadStamp(){
   verify();const a=sourceAsset();if(!a)return
   const l=a.layers.find(l=>l.id===stampLayer.value);if(!l)return
   const r=await api('render.preview',{assetId:a.id,layerId:l.id});verify();if(!dialog.open)return
   sourceStamp.set(r.result.data,a.width,a.height,Number(stampZoom.z.value));syncRect()
 }
 function chooseStampAsset(){
   const a=sourceAsset();if(!a)return
   stampLayer.replaceChildren(...a.layers.filter(l=>sourceLayer(a,l)).map(l=>new Option(l.name,l.id)))
   sx.value=sy.value='0';sw.value=Math.min(8,a.width);sh.value=Math.min(8,a.height)
 }
 stampAsset.onchange=()=>safe(async()=>{detachPreset();dirtyBrush();chooseStampAsset();await loadStamp()});stampLayer.onchange=()=>safe(async()=>{detachPreset();dirtyBrush();await loadStamp()})
 for(const node of [sx,sy,sw,sh])node.addEventListener('input',()=>{detachPreset();syncRect();dirtyBrush()})
 for(const node of [spacing,rotation,variation,seed,margin]){node.addEventListener('input',()=>{detachPreset();dirtyBrush()});node.addEventListener('change',()=>{detachPreset();dirtyBrush()})}
 for(const node of [brushColors]){node.addEventListener('input',dirtyBrush);node.addEventListener('change',dirtyBrush)}
 const presetDetails=el('details'),presetSelect=select([['','Choose material brush preset']],''),
    presetName=txt(''),importName=txt(''),presetStatus=el('p'),portableFile=Object.assign(el('input'),{type:'file',accept:'.json,application/json'})
 presetName.maxLength=96;importName.maxLength=96;presetStatus.setAttribute('role','status');presetStatus.className='muted'
 const presetActions=el('div');presetActions.className='modular-part-actions'
 const presetWriteActions=el('div');presetWriteActions.className='modular-part-actions'
 const selectedPreset=()=>presets.find(p=>p.id===presetSelect.value)
 function presetMessage(p){
   if(!p)return t('No saved brush loaded. The fields below define a custom brush.')
   const state=t(p.status==='ready'?'Ready source crop':p.status==='missing'?'Missing source asset or layer':'Stale source crop')
   return t('Brush preset: {name}. {state}.',{name:p.name,state})+(p.paletteCompatible===false?' '+t('The current locked palette is not compatible.'):'')+(p.issues?.length?' '+p.issues.map(x=>t(x)).join(' · '):'')
 }
 function refreshPresetControls(){
   const p=selectedPreset();loadPreset.disabled=!p;updatePreset.disabled=!p||Boolean(activePreset?.id===p.id&&p.status==='missing');deletePreset.disabled=!p;exportPreset.disabled=!p||p.status!=='ready'
   presetStatus.textContent=activePreset?presetMessage(activePreset):presetMessage(null)
   if(p&&(!activePreset||p.id!==activePreset.id))presetStatus.textContent+=' '+presetMessage(p)
 }
 function detachPreset(){
   if(!activePreset)return
   activePreset=null;refreshPresetControls();presetStatus.textContent=t('Brush parameters changed. This is a custom brush now; save or explicitly update the preset to reuse it.')
 }
 async function refreshPresets(id){
   const r=await api('material_brush_preset.list',{});verify();presets=r.result.presets??[]
   presetSelect.replaceChildren(new Option(t('Choose material brush preset'),''),...presets.map(p=>new Option(p.name+' · '+t(p.status==='ready'?'Ready source crop':p.status==='missing'?'Missing source asset or layer':'Stale source crop'),p.id)))
   if(id&&presets.some(p=>p.id===id))presetSelect.value=id
   refreshPresetControls()
 }
 function refreshSourceAssets(){
   const id=stampAsset.value;sourceOptions=getAssets().filter(a=>a.layers.some(l=>sourceLayer(a,l)))
   stampAsset.replaceChildren(...sourceOptions.map(a=>new Option(a.name,a.id)));if(sourceOptions.some(a=>a.id===id))stampAsset.value=id
 }
 async function fillPreset(p){
   activePreset=p;presetName.value=p.name
   const a=sourceOptions.find(a=>a.id===p.sourceAssetId)
   if(a&&a.layers.some(l=>l.id===p.sourceLayerId&&sourceLayer(a,l))){
     stampAsset.value=p.sourceAssetId;chooseStampAsset();stampLayer.value=p.sourceLayerId
     sx.value=p.sourceRect.x;sy.value=p.sourceRect.y;sw.value=p.sourceRect.width;sh.value=p.sourceRect.height;await loadStamp()
   }
   brushColors.value=p.settings.baseColors.join(', ');spacing.value=p.settings.spacing;rotation.value=String(p.settings.rotation);variation.value=p.settings.variation;seed.value=p.settings.seed;margin.value=p.settings.margin
   dirtyBrush();refreshPresetControls()
 }
 presetSelect.onchange=()=>{refreshPresetControls()}
 const loadPreset=button('Load brush preset',()=>safe(async()=>{
   verify();if(!presetSelect.value)return
   const r=await api('material_brush_preset.get',{presetId:presetSelect.value});verify();if(!dialog.open)return
   await fillPreset(r.result.preset)
 }))
 function presetArgs(id){
   if(!presetName.value.trim())throw Error(t('Enter a brush preset name.'))
   if(![sx,sy,sw,sh,spacing,seed,margin].every(n=>n.reportValidity()))return null
   const baseColors=parseColors(brushColors.value)
   if(!baseColors.length||baseColors.length>16||baseColors.some(c=>!rgb(c)))throw Error(t('Choose up to 16 exact base colors.'))
   return {name:presetName.value.trim(),...(id?{presetId:id}:{}),sourceAssetId:stampAsset.value,sourceLayerId:stampLayer.value,sourceRect:rect(),settings:{baseColors,spacing:spacing.valueAsNumber,rotation:Number(rotation.value),variation:variation.value,seed:seed.valueAsNumber,margin:margin.valueAsNumber}}
 }
 async function savePreset(id){
   verify();const args=presetArgs(id);if(!args)return
   const result=await change('material_brush_preset.save',args);version=getVersion();dirtyBrush();await refreshPresets(result.preset.id);activePreset=result.preset;refreshPresetControls();status.textContent=t('Brush preset saved and source crop pinned.')
 }
 const saveNewPreset=button('Save new brush preset',()=>safe(()=>savePreset()))
 const updatePreset=button('Update selected brush preset',()=>safe(()=>selectedPreset()?savePreset(presetSelect.value):undefined))
 const deletePreset=button('Remove brush preset',()=>safe(async()=>{
   verify();if(!presetSelect.value)return
   const id=presetSelect.value;await change('material_brush_preset.delete',{presetId:id});version=getVersion();if(activePreset?.id===id)activePreset=null;dirtyBrush();await refreshPresets();status.textContent=t('Brush preset removed; source artwork is unchanged.')
 }))
 const exportPreset=button('Export portable brush JSON',()=>safe(async()=>{
   verify();if(!presetSelect.value)return
   const {result}=await api('material_brush_preset.export',{presetId:presetSelect.value});verify();if(!dialog.open)return
   const a=el('a'),bytes=Uint8Array.from(atob(result.data),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:result.mimeType}));a.href=url;a.download=result.fileName;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)
 }))
 const importPreset=button('Import portable brush',()=>safe(async()=>{
   verify();const file=portableFile.files?.[0];if(!file)throw Error(t('Choose a portable brush JSON file.'))
   if(file.size>49000)throw Error(t('Invalid or oversized material brush file'))
   const bytes=new Uint8Array(await file.arrayBuffer());verify();let raw='';for(const b of bytes)raw+=String.fromCharCode(b)
   const result=await change('material_brush_preset.import',{data:btoa(raw),...(importName.value.trim()?{name:importName.value.trim()}:{})})
   version=getVersion();restoreTarget();verify();refreshSourceAssets();await refreshPresets(result.preset.id);await fillPreset(result.preset);portableFile.value='';clearRemap();status.textContent=t('Portable brush imported as a separate editable source.')
 }))
 const remapSection=el('section'),mappingList=el('div'),remapPictures=el('div'),remapStatus=el('p')
 remapSection.className='modular-work';remapSection.hidden=true;mappingList.className='material-remap-list';remapPictures.className='material-remap-pictures';remapStatus.setAttribute('role','status');remapStatus.className='muted'
 let remapInput=null,remapRows=[],remapReview=null
 const clearRemapReview=()=>{remapReview=null;remapApply.disabled=true;remapPictures.replaceChildren();remapStatus.textContent=''}
 function clearRemap(){remapInput=null;remapRows=[];mappingList.replaceChildren();remapSection.hidden=true;clearRemapReview()}
 const prepareRemap=button('Inspect portable brush palette',()=>safe(async()=>{
   verify();clearRemap();const file=portableFile.files?.[0];if(!file)throw Error(t('Choose a portable brush JSON file.'))
   if(file.size>49000)throw Error(t('Invalid or oversized material brush file'))
   const bytes=new Uint8Array(await file.arrayBuffer());verify();let raw='';for(const b of bytes)raw+=String.fromCharCode(b)
   const data=btoa(raw),{result}=await api('material_brush_preset.inspect_file',{data});verify();if(!dialog.open)return
   const w=result.source?.width??result.sourceWidth??result.width,h=result.source?.height??result.sourceHeight??result.height
   const colors=result.sourceColors??[]
   if(!colors.length||colors.length>272||!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>32||h>32)throw Error(t('Too many portable brush colors for this mapping editor.'))
   remapInput={data,w,h};remapSection.hidden=false
   for(const item of colors){
     const from=item.color
     const row=el('div');row.className='material-remap-row';const mark=el('span');mark.className='material-remap-swatch';mark.style.backgroundColor=from
     const role=el('small',item.usedInSource&&item.usedInBase?'Stamp and base color':item.usedInSource?'Stamp color':'Base color')
     const caption=el('div');caption.append(el('strong',from),role)
     const input=style.locked?select([['','Choose a palette color'],...style.palette.map(c=>[c.toLowerCase(),c])],style.palette.some(c=>c.toLowerCase()===from)?from:''):Object.assign(el('input'),{type:'color',value:from})
     input.setAttribute('aria-label',t('Map color {color}',{color:from}));input.oninput=input.onchange=clearRemapReview
     row.append(mark,caption,input);mappingList.append(row);remapRows.push({from,input})
   }
   remapStatus.textContent=t('Map every source and base color before previewing. Import never replaces the original file.')
 },remapStatus))
 const remapPreview=button('Preview palette adaptation',()=>safe(async()=>{
   clearRemapReview();verify();if(!remapInput)return
   const mapping=remapRows.map(({from,input})=>({from,to:input.value.toLowerCase()}));if(mapping.some(m=>!rgb(m.to)))throw Error(t('Choose a target color for every mapping row.'))
   const args={data:remapInput.data,...(importName.value.trim()?{name:importName.value.trim()}:{}),mapping}
   const r=await api('material_brush_preset.remap_preview',{...args,expectedVersion:version});verify();if(!dialog.open)return
   const scale=Math.max(1,Math.min(4,Math.floor(128/Math.max(remapInput.w,remapInput.h))))
   showPicture(remapPictures,r.result.before,'Original portable brush',remapInput.w,remapInput.h,scale);showPicture(remapPictures,r.result.after,'Palette-adapted brush',remapInput.w,remapInput.h,scale)
   remapReview={...args,fingerprint:r.result.fingerprint,expectedVersion:r.version};remapApply.disabled=false
   remapStatus.textContent=t('Review the actual palette-adapted native pixels. The import creates a separate editable source.')
 },remapStatus))
 const remapApply=button('Import reviewed palette adaptation',()=>safe(async()=>{
   if(!remapReview)return;verify();const request=remapReview;clearRemapReview()
   const result=await change('material_brush_preset.remap_import',request);version=getVersion();restoreTarget();verify();refreshSourceAssets();await refreshPresets(result.preset.id);await fillPreset(result.preset);portableFile.value='';clearRemap()
   status.textContent=t('Portable brush imported as a separate editable source.')
 },remapStatus));remapApply.className='primary';remapApply.disabled=true
 portableFile.onchange=clearRemap;importName.addEventListener('input',clearRemapReview)
 const remapActions=el('div');remapActions.className='modular-part-actions';remapActions.append(remapPreview,remapApply)
 remapSection.append(el('h3','Explicit brush palette adaptation'),mappingList,remapActions,remapPictures,remapStatus)
 presetActions.append(loadPreset,saveNewPreset,updatePreset,deletePreset,exportPreset);presetWriteActions.append(importPreset,prepareRemap)
 presetDetails.append(el('summary','Reusable material brush presets'),el('p','A preset pins the exact source crop and brush settings. Editing the crop requires explicit re-save. Only base colors may be overridden when replaying a loaded preset.'),field('Saved material brush preset',presetSelect),field('Brush preset name',presetName),presetActions,presetStatus,field('Portable brush file',portableFile),field('Portable import name (optional)',importName),presetWriteActions,remapSection)

 const undoPoint=button('Remove last path point',()=>{points.pop();targetView.mark(points);pathInfo.textContent=t('Path points: {count}.',{count:points.length});dirtyBrush()})
 const clearPath=button('Clear stamp path',()=>{points=[];targetView.mark(points);pathInfo.textContent=t('Path points: {count}.',{count:0});dirtyBrush()})
 const previewBrush=button('Preview material stamp',()=>safe(async()=>{
   dirtyBrush();verify();if(!activeSelection)throw Error(t('Activate a material selection first.'))
   if(activePreset?.status&&activePreset.status!=='ready')throw Error(t(activePreset.status==='stale'?'Material brush preset source is stale; explicitly review and save again':'Material brush preset source is missing; explicitly review and save again'))
   if(!points.length)throw Error(t('Click the target image to place stamp path points.'))
   if(![sx,sy,sw,sh,spacing,seed,margin].every(n=>n.reportValidity()))return
   const baseColors=parseColors(brushColors.value);if(!baseColors.length||baseColors.length>16||baseColors.some(c=>!rgb(c)))throw Error(t('Choose up to 16 exact base colors.'))
   const args={assetId:asset.id,layerId:layer.id,baseColors,sourceAssetId:stampAsset.value,sourceLayerId:stampLayer.value,sourceRect:rect(),points:structuredClone(points),spacing:spacing.valueAsNumber,rotation:Number(rotation.value),variation:variation.value,seed:seed.valueAsNumber,margin:margin.valueAsNumber}
   const tool=activePreset?'material_brush_preset.preview':'material_brush.preview'
   const request=activePreset?{presetId:activePreset.id,assetId:asset.id,layerId:layer.id,points:structuredClone(points),baseColors}:{...args}
   const r=await api(tool,{...request,expectedVersion:version});verify();if(!dialog.open)return
   const before=showPicture(brushPictures,r.result.before,'Original appearance',asset.width,asset.height),after=showPicture(brushPictures,r.result.after,'Effect preview',asset.width,asset.height)
   const zoom=select([['1','1×'],['2','2×'],['4','4×']],'1');zoom.onchange=()=>{for(const img of [before,after]){img.style.width=asset.width*Number(zoom.value)+'px';img.style.height=asset.height*Number(zoom.value)+'px'}};brushPictures.append(field('Material stamp preview zoom',zoom))
   brushReview=r.result.changed?{args:{...request,fingerprint:r.result.fingerprint,expectedVersion:r.version},tool:activePreset?'material_brush_preset.apply':'material_brush.apply'}:null;applyBrush.disabled=!brushReview
   status.textContent=t(r.result.changed?'Material stamp preview ready. Review before applying one Undo.':'No selected interior material pixels would change')+' '+t('Pixels changed: {count}',{count:r.result.metrics?.changedPixels??'—'})
 }))
 const applyBrush=button('Apply material stamp',()=>safe(async()=>{
   if(!brushReview)return;verify();const reviewed=brushReview;brushReview=null;applyBrush.disabled=true
   await change(reviewed.tool,reviewed.args);version=getVersion();dialog.close()
 }));applyBrush.className='primary';applyBrush.disabled=true
 const guideEligible=(a,l)=>Boolean(a&&l&&a.width===asset.width&&a.height===asset.height&&a.frames.length===1&&!a.skeleton&&!a.rigs?.length&&!a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.tileset&&!a.grid&&!a.layers.some(v=>v.attachment)&&
   !l.vector&&!l.hasMask&&!l.x&&!l.y&&l.opacity===1&&l.blend==='normal'&&!Object.keys(a.frames[0].overrides?.[l.id]??{}).length&&(a.id!==asset.id||l.id!==layer.id&&!l.visible))
 const guideOptions=()=>getAssets().filter(a=>a.layers.some(l=>guideEligible(a,l)))
 const guideAsset=select([['','Choose grayscale height guide'],...guideOptions().map(a=>[a.id,a.name])],''),
   guideLayer=select([]),guideView=nativeView(null,'Native grayscale height guide','material-native-height-image'),guideZoom=chooseZoom('Height guide preview zoom',guideView,asset.width,asset.height)
 const guidePlaneLayer=select([['','No plane labels']],'')
 const guidePlaneHelp=el('p','Optional authored plane labels: use distinct opaque grayscale values 1–255 for different surfaces, and exactly the same transparent pixels as the height guide. The tool samples only within one labeled plane; it does not infer geometry.');guidePlaneHelp.className='muted';guidePlaneHelp.id='material-relief-plane-help'
 guidePlaneLayer.setAttribute('aria-describedby',guidePlaneHelp.id)
 const guidePlaneOptions=el('div');guidePlaneOptions.hidden=true;guidePlaneOptions.append(field('Plane label layer (optional)',guidePlaneLayer),guidePlaneHelp)
 const useNamedPlanes=Object.assign(el('input'),{type:'checkbox'})
 const namedPlaneHelp=el('p','Choose 2–8 saved material masks on this sprite. Masks must not overlap; every opaque height-guide pixel must belong to exactly one chosen mask.');namedPlaneHelp.id='material-named-plane-help';namedPlaneHelp.className='muted'
 useNamedPlanes.setAttribute('aria-describedby',namedPlaneHelp.id)
 const namedPlaneList=el('fieldset'),namedPlaneLegend=el('legend','Choose named plane masks');namedPlaneList.append(namedPlaneLegend);namedPlaneList.className='modular-layers';namedPlaneList.setAttribute('aria-describedby',namedPlaneHelp.id)
 const namedPlaneChoices=el('div');namedPlaneChoices.append(namedPlaneHelp,namedPlaneList);namedPlaneChoices.hidden=true
 const namedPlaneOptions=el('div');namedPlaneOptions.hidden=true;namedPlaneOptions.append(toggle('Use saved material masks as planes',useNamedPlanes),namedPlaneChoices)
 let hasPlaneLayer=false
 const namedPlaneIds=()=>[...namedPlaneList.querySelectorAll('input:checked')].map(n=>n.value).sort()
 function syncPlaneControls(){
   const enabled=masks.length>=2
   namedPlaneOptions.hidden=!enabled
   if(!enabled)useNamedPlanes.checked=false
   namedPlaneChoices.hidden=!useNamedPlanes.checked
   guidePlaneOptions.hidden=!hasPlaneLayer||useNamedPlanes.checked
   const count=namedPlaneIds().length
   for(const box of namedPlaneList.querySelectorAll('input'))box.disabled=!box.checked&&count>=8
   invalidateRelief();updateReliefControls()
 }
 function refreshPlaneMasks(){
   const chosen=new Set(namedPlaneIds())
   namedPlaneList.replaceChildren(namedPlaneLegend,...masks.map(m=>{
     const box=Object.assign(el('input'),{type:'checkbox',value:m.id,checked:chosen.has(m.id)})
     box.setAttribute('aria-label',m.name);box.addEventListener('change',syncPlaneControls)
     return toggle(m.name+' · '+m.pixels+' px',box)
   }))
   syncPlaneControls()
 }
 useNamedPlanes.onchange=syncPlaneControls
 const reliefBase=txt(''),reliefRamp=txt(''),rampMode=select([['manual','Manual relief ramp'],['project','Project material ramp']],'manual')
 const authoredRamps=Object.entries(style?.materials??{}).filter(([,colors])=>Array.isArray(colors)&&colors.length===4&&colors.every(rgb))
 const reliefMaterial=select([['','Choose a project material'],...authoredRamps.map(([k])=>[k,k])],'')
 const lightSource=select([['manual','Manual light direction'],['project','From project profile']],'manual'),
  reliefLight=select([['top-left','Top left'],['top','Top'],['top-right','Top right'],['left','Left'],['right','Right'],['bottom-left','Bottom left'],['bottom','Bottom'],['bottom-right','Bottom right']],'top-left')
 const depth=num(4,1,8),radius=num(1,1,3),maxSteps=num(1,1,3),threshold=num(8,0,50)
 const reliefPictures=el('div');reliefPictures.className='modular-pictures'
 const reliefInfo=el('p');reliefInfo.className='muted'
 const rampField=field('Relief ramp colors (darkest to lightest)',reliefRamp),materialField=field('Project material',reliefMaterial),lightField=field('Light direction',reliefLight),rampSwatches=el('div');rampSwatches.className='ink-ramp-swatches'
 function invalidateRelief(){reliefReview=null;reliefApply.disabled=true;reliefPictures.replaceChildren()}
 function updateReliefControls(){
   reliefPreview.disabled=!activeSelection||!guideAsset.value||!guideLayer.value||(useNamedPlanes.checked&&namedPlaneIds().length<2)
   reliefInfo.textContent=t(!activeSelection?'Activate a material selection first.':!guideOptions().length?'Create a grayscale guide with exactly the target canvas dimensions. A separate hidden layer on the same asset can be used.':!guideAsset.value?'Choose an explicit grayscale height guide.':'Canvas selection is active. Review relief before applying.')
 }
 function updateRampFields(){
   rampField.hidden=rampMode.value==='project';materialField.hidden=rampMode.value!=='project';lightField.hidden=lightSource.value==='project'
   const colors=rampMode.value==='project'?authoredRamps.find(([key])=>key===reliefMaterial.value)?.[1]??[]:parseColors(reliefRamp.value)
   rampSwatches.replaceChildren(...colors.filter(rgb).map(c=>{const sw=el('span');sw.style.backgroundColor=c;sw.title=c;return sw}));invalidateRelief()
 }
 function refreshGuideAssets(){
   const id=guideAsset.value;guideAsset.replaceChildren(new Option(t('Choose grayscale height guide'),''),...guideOptions().map(a=>new Option(a.name,a.id)));if(guideOptions().some(a=>a.id===id))guideAsset.value=id
 }
 async function refreshGuideLayer(keep=false){
   invalidateRelief();verify();const a=guideOptions().find(a=>a.id===guideAsset.value),l=guideLayer.value
   guideLayer.replaceChildren(...(a?.layers.filter(v=>guideEligible(a,v))??[]).map(v=>new Option(v.name,v.id)))
   if(keep&&a?.layers.some(v=>v.id===l&&guideEligible(a,v)))guideLayer.value=l
   const oldPlane=keep?guidePlaneLayer.value:'',planeLayers=(a?.layers.filter(v=>guideEligible(a,v)&&v.id!==guideLayer.value)??[])
   guidePlaneLayer.replaceChildren(new Option(t('No plane labels'),''),...planeLayers.map(v=>new Option(v.name,v.id)))
   if(planeLayers.some(v=>v.id===oldPlane))guidePlaneLayer.value=oldPlane
   hasPlaneLayer=planeLayers.length>0;syncPlaneControls()
   guideView.outer.hidden=!a||!guideLayer.value
   if(a&&guideLayer.value){const r=await api('render.preview',{assetId:a.id,layerId:guideLayer.value});verify();if(dialog.open)guideView.set(r.result.data,a.width,a.height,Number(guideZoom.z.value))}
   invalidateRelief();updateReliefControls()
 }
 guideAsset.onchange=()=>safe(()=>refreshGuideLayer());guideLayer.onchange=()=>safe(()=>refreshGuideLayer(true));guidePlaneLayer.onchange=invalidateRelief
 const reliefPreview=button('Preview material relief',()=>safe(async()=>{
   invalidateRelief();verify();if(!activeSelection)throw Error(t('Activate a material selection first.'))
   if(!guideAsset.value||!guideLayer.value)throw Error(t('Choose an explicit grayscale height guide.'))
   if(![depth,radius,maxSteps,threshold].every(n=>n.reportValidity()))return
   const baseColors=parseColors(reliefBase.value),ramp=parseColors(reliefRamp.value)
   if(!baseColors.length||baseColors.length>8||baseColors.some(c=>!rgb(c)))throw Error(t('Choose 1–8 exact relief base colors.'))
   if(rampMode.value==='manual'&&(ramp.length<3||ramp.length>8||ramp.some(c=>!rgb(c))))throw Error(t('Choose 3–8 ordered relief ramp colors.'))
   if(rampMode.value==='project'&&!reliefMaterial.value)throw Error(t('Choose a project material'))
   const args={assetId:asset.id,layerId:layer.id,guideAssetId:guideAsset.value,guideLayerId:guideLayer.value,...(useNamedPlanes.checked?{guidePlaneMaskIds:namedPlaneIds()}:guidePlaneLayer.value&&!guidePlaneOptions.hidden?{guidePlaneLayerId:guidePlaneLayer.value}:{}),baseColors,
     ...(rampMode.value==='manual'?{ramp}:{projectMaterial:reliefMaterial.value}),lightSource:lightSource.value,...(lightSource.value==='manual'?{light:reliefLight.value}:{}),
     depth:depth.valueAsNumber,radius:radius.valueAsNumber,maxSteps:maxSteps.valueAsNumber,threshold:threshold.valueAsNumber}
   const r=await api('material_relief.preview',{...args,expectedVersion:version});verify();if(!dialog.open)return
   const before=showPicture(reliefPictures,r.result.before,'Original appearance',asset.width,asset.height),after=showPicture(reliefPictures,r.result.after,'Effect preview',asset.width,asset.height)
   const zoom=select([['1','1×'],['2','2×'],['4','4×']],'1');zoom.onchange=()=>{for(const img of [before,after]){img.style.width=asset.width*Number(zoom.value)+'px';img.style.height=asset.height*Number(zoom.value)+'px'}};reliefPictures.append(field('Material relief output zoom',zoom))
   const changedDetails=el('details');changedDetails.append(el('summary','Changed relief pixels'));const changedImage=showPicture(changedDetails,r.result.changedMask,'Changed relief pixels',asset.width,asset.height);zoom.addEventListener('change',()=>{changedImage.style.width=asset.width*Number(zoom.value)+'px';changedImage.style.height=asset.height*Number(zoom.value)+'px'});reliefPictures.append(changedDetails)
   const resolved=el('p');resolved.className='muted';resolved.textContent=t('Applied light: {light}. Ramp: {ramp}.',{light:t(({ 'top-left':'Top left',top:'Top','top-right':'Top right',left:'Left',right:'Right','bottom-left':'Bottom left',bottom:'Bottom','bottom-right':'Bottom right'})[r.result.effectiveLight]??r.result.effectiveLight),ramp:r.result.resolvedRamp.join(' → ')});reliefPictures.append(resolved)
   reliefReview=r.result.changed?{...args,fingerprint:r.result.fingerprint,expectedVersion:r.version}:null;reliefApply.disabled=!reliefReview
   const m=r.result.metrics;status.textContent=t('Lightened: {lightened}. Darkened: {darkened}. Flat: {flat}. Protected: {protected}.',{lightened:m.lightenedPixels,darkened:m.darkenedPixels,flat:m.flatPixels,protected:m.protectedPixels})
   if(Number.isInteger(m.planeCount))status.textContent+=' '+t('Authored planes: {count}. Plane boundary pixels: {boundary}.',{count:m.planeCount,boundary:m.planeBoundaryPixels})
   if(!r.result.changed)status.textContent+=' '+t('No selected interior material pixels would change')
 }))
 const reliefApply=button('Apply material relief',()=>safe(async()=>{
   if(!reliefReview)return;verify();const args=reliefReview;reliefReview=null;reliefApply.disabled=true
   await change('material_relief.apply',args);version=getVersion();dialog.close()
 }));reliefApply.className='primary';reliefApply.disabled=true
 for(const node of [reliefBase,depth,radius,maxSteps,threshold])node.addEventListener('input',invalidateRelief)
 for(const node of [rampMode,reliefMaterial,lightSource,reliefLight])node.addEventListener('change',updateRampFields)
 reliefRamp.addEventListener('input',updateRampFields)
 const reliefActions=el('div');reliefActions.className='modular-part-actions';reliefActions.append(reliefPreview,reliefApply)
 reliefStep.append(el('h3','Directional material relief'),reliefInfo,el('p','Paint a grayscale height guide at the exact same canvas size. Dark pixels are low, light pixels high; transparent guide pixels are excluded. Use a separate asset or hide a same-asset guide layer. No shape or texture is inferred.'),field('Height guide asset',guideAsset),field('Height guide layer',guideLayer),guideZoom.field,guideView.outer,namedPlaneOptions,guidePlaneOptions,
   field('Exact relief base colors',reliefBase),field('Relief ramp source',rampMode),rampField,materialField,rampSwatches,field('Relief light source',lightSource),lightField,
   group(field('Relief depth',depth),field('Height sampling radius (px)',radius),field('Maximum ramp steps',maxSteps),field('Slope threshold (%)',threshold)),reliefActions,reliefPictures)
 const tabMask=button('1. Material mask',()=>showStep('mask')),tabBrush=button('2. Material stamp',()=>showStep('brush')),tabRelief=button('3. Material relief',()=>showStep('relief'))
 function showStep(step){maskStep.hidden=step!=='mask';brushStep.hidden=step!=='brush';reliefStep.hidden=step!=='relief';tabMask.classList.toggle('primary',step==='mask');tabBrush.classList.toggle('primary',step==='brush');tabRelief.classList.toggle('primary',step==='relief');status.textContent='';if(step==='brush')updateSelectionInfo();if(step==='relief'){if(!reliefBase.value){const mask=parseColors(chooseMaskColors.value),brush=parseColors(brushColors.value);if(mask.length&&mask.length<=16&&mask.every(rgb))reliefBase.value=mask.join(', ');else if(brush.length&&brush.length<=16&&brush.every(rgb))reliefBase.value=brush.join(', ')}refreshGuideAssets();updateRampFields();updateReliefControls()}}
 const tabBar=el('div');tabBar.className='modular-part-actions';tabBar.append(tabMask,tabBrush,tabRelief)
 const maskActions=el('div');maskActions.className='modular-part-actions';maskActions.append(previewMask,saveMask)
 const useActions=el('div');useActions.className='modular-part-actions';useActions.append(activateMask,removeMask)
 maskStep.append(el('h3','Define a material area'),el('p','Click exact opaque source pixels to collect RGB colors and optional connected seeds. This is a deterministic mask, not object recognition.'),maskZoom.field,maskView.outer,el('strong','Material layers'),maskLayerList,ownershipOptions,field('Exact material colors',chooseMaskColors),maskColorHelp,toggle('Use connected seed pixels',seedToggle),seedInfo,clearSeeds,field('Selection update',combine),field('Material mask name',maskName),maskActions,maskPictures,field('Saved material masks',savedSelect),useActions,refineDetails)
 brushStep.append(el('h3','Stamp native material details'),selectionInfo,presetDetails,el('p','Choose an editable raster stamp from your asset library. Transparent pixels in the native crop leave the target untouched. Create stamps using the normal canvas tools.'),field('Stamp source asset',stampAsset),field('Stamp source layer',stampLayer),stampZoom.field,sourceStamp.outer,group(field('Crop X (px)',sx),field('Crop Y (px)',sy),field('Crop width (px)',sw),field('Crop height (px)',sh)),field('Exact material colors',brushColors),targetZoom.field,targetView.outer,el('p','Click target pixels to define a path. Native dabs repeat at the chosen spacing; the preview shows actual output.'),pathInfo,undoPoint,clearPath,group(field('Stamp spacing (px)',spacing),field('Stamp rotation',rotation),field('Stamp variation',variation),field('Seed',seed),field('Contour margin (px)',margin)),previewBrush,applyBrush,brushPictures)
 const header=el('header');header.className='modular-header';header.append(el('h2','Material brush studio'),button('Close',()=>dialog.close()))
 work.append(tabBar,maskStep,brushStep,reliefStep,status);dialog.append(header,el('p',layer.name),work)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal()
 seedInfo.textContent=t('Seed pixels: {count}.',{count:0});pathInfo.textContent=t('Path points: {count}.',{count:0});showStep(initialStep==='mask'?'mask':activeSelection?'brush':'mask');chooseStampAsset();guideView.outer.hidden=true;updateRampFields();updateReliefControls()
 safe(async()=>{verify();const {result}=await api('render.preview',{assetId:asset.id});verify();if(!dialog.open)return
   maskView.set(result.data,asset.width,asset.height,Number(maskZoom.z.value));refineView.set(result.data,asset.width,asset.height,Number(refineZoom.z.value));targetView.set(result.data,asset.width,asset.height,Number(targetZoom.z.value))
   await maskView.img.decode();if(!dialog.open)return;sampleCanvas.getContext('2d').drawImage(maskView.img,0,0);await loadStamp();await refreshMasks();await refreshPresets();updateSelectionInfo()
 })
}
