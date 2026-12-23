import {t as translate} from './i18n.js'
import {supportsMaterialCourses} from './material-courses-panel.js'

export const supportsMaterialBrushStudio=(a,l)=>supportsMaterialCourses(a,l)&&!a.atlasId&&!a.layers.some(v=>v.vector||v.attachment)
const rgb=v=>/^#[0-9a-f]{6}$/i.test(v)
const parseColors=value=>[...new Set(value.split(/[\s,;]+/).filter(Boolean).map(c=>c.toLowerCase()))]
const sourceLayer=(a,l)=>Boolean(a&&l&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.grid&&!a.tileset&&!a.sceneStage&&!l.vector&&!l.hasMask&&!l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!l.x&&!l.y&&!Object.keys(a.frames[0].overrides?.[l.id]??{}).length)

export function openMaterialBrushStudio({asset,layer,assets,api,change,getVersion,sameTarget,style,t=translate}){
 if(!supportsMaterialBrushStudio(asset,layer))return
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);return n}
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
 const field=(label,node)=>{const n=el('label',label);n.className='control';node.setAttribute('aria-label',t(label));n.append(node);return n}
 const num=(v,min,max)=>Object.assign(el('input'),{type:'number',value:v,min,max,required:true,step:1})
 const select=(pairs,value)=>{const n=el('select');n.append(...pairs.map(([v,label])=>new Option(t(label),v)));if(value!==undefined)n.value=String(value);return n}
 const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
 const toggle=(label,n)=>{const row=el('label');row.className='toggle';row.append(n,document.createTextNode(t(label)));return row}
 const txt=v=>Object.assign(el('input'),{type:'text',value:v,maxLength:256})
 const dialog=el('dialog'),work=el('section'),status=el('p'),maskStep=el('section'),brushStep=el('section')
 dialog.className='modular-dialog material-brush-dialog';dialog.setAttribute('aria-label',t('Material brush studio'))
 work.className='modular-work';status.setAttribute('role','status');status.className='modular-status'
 maskStep.className=brushStep.className='modular-work'
 let version=getVersion(),busy=false,maskReview=null,brushReview=null,activeSelection=Boolean(asset.hasSelection),masks=[],seeds=[],points=[]
 const verify=()=>{if(!sameTarget()||getVersion()!==version)throw Error(t('Project changed; reopen Material brush studio.'))}
 const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
 const dirtyBrush=()=>{brushReview=null;applyBrush.disabled=true;brushPictures.replaceChildren();status.textContent=''}
 const dirtyMask=()=>{maskReview=null;saveMask.disabled=true;maskPictures.replaceChildren();status.textContent='';dirtyBrush()}
 function nativeView(onClick,alt){
   const outer=el('div'),inner=el('div'),img=el('img'),guides=el('div')
   outer.className='material-native-viewport';inner.className='material-native-image';guides.className='material-native-guides'
   img.alt=t(alt);inner.append(img,guides);outer.append(inner)
   let w=1,h=1,z=1
   const resize=()=>{inner.style.width=w*z+'px';inner.style.height=h*z+'px'}
   inner.onclick=e=>{if(busy||!onClick)return;const b=inner.getBoundingClientRect(),x=Math.floor((e.clientX-b.left)*w/b.width),y=Math.floor((e.clientY-b.top)*h/b.height);if(x>=0&&x<w&&y>=0&&y<h)onClick(x,y)}
   return {outer,inner,img,guides,set(data,width,height,zoom){img.src='data:image/png;base64,'+data;w=width;h=height;z=zoom;resize()},zoom(value){z=value;resize()},mark(list){
     guides.replaceChildren(...list.map(([x,y],i)=>{const n=el('span',String(i+1));n.className='material-point';n.style.left=((x+.5)/w*100)+'%';n.style.top=((y+.5)/h*100)+'%';return n}))
   },rect(r){guides.replaceChildren();const n=el('span');n.className='material-crop';Object.assign(n.style,{left:r.x/w*100+'%',top:r.y/h*100+'%',width:r.width/w*100+'%',height:r.height/h*100+'%'});guides.append(n)}}
 }
 const chooseZoom=(label,view,width,height)=>{const z=select([['1','1×'],['2','2×'],['4','4×'],['8','8×']],Math.max(width,height)<=64?4:Math.max(width,height)<=128?2:1);z.onchange=()=>view.zoom(Number(z.value));return {z,field:field(label,z)}}
 const chooseMaskColors=txt(''),maskName=txt(t('Material area')),seedToggle=Object.assign(el('input'),{type:'checkbox',checked:true}),combine=select([['replace','Replace current selection'],['add','Add to current selection'],['subtract','Subtract from selection'],['intersect','Intersect with selection']],'replace')
 maskName.maxLength=64;chooseMaskColors.maxLength=384
 const maskLayerList=el('div');maskLayerList.className='modular-layers'
 for(const l of asset.layers.filter(l=>sourceLayer(asset,l))){
   const box=Object.assign(el('input'),{type:'checkbox',value:l.id,checked:l.id===layer.id});box.setAttribute('aria-label',l.name);maskLayerList.append(toggle(l.name,box))
 }
 const maskView=nativeView((x,y)=>{
   try{
     const ctx=sampleCanvas.getContext('2d',{willReadFrequently:true}),d=ctx.getImageData(x,y,1,1).data
     if(d[3]!==255){status.textContent=t('Choose an opaque material pixel.');return}
     const color='#'+[...d.slice(0,3)].map(v=>v.toString(16).padStart(2,'0')).join('')
     const values=parseColors(chooseMaskColors.value);if(!values.includes(color))values.push(color)
     if(values.length>16){status.textContent=t('Choose up to 16 exact base colors.');return}
     chooseMaskColors.value=values.join(', ');brushColors.value=chooseMaskColors.value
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
 const updateSelectionInfo=()=>{selectionInfo.textContent=t(activeSelection?'Canvas selection is active. Review or apply a stamp below.':'No canvas selection is active. Preview, save and activate a material mask first.');previewBrush.disabled=!activeSelection}
 function showPicture(holder,data,label,w,h,scale=1){
   const fig=el('figure'),img=el('img');img.src='data:image/png;base64,'+data;img.alt=t(label);img.style.width=w*scale+'px';img.style.height=h*scale+'px';fig.append(img,el('figcaption',t(label)));holder.append(fig);return img
 }
 const previewMask=button('Preview material mask',()=>safe(async()=>{
   dirtyMask();verify();const colors=parseColors(chooseMaskColors.value)
   if(!colors.length||colors.length>16||colors.some(c=>!rgb(c)))throw Error(t('Choose up to 16 exact base colors.'))
   const layerIds=[...maskLayerList.querySelectorAll('input:checked')].map(n=>n.value)
   if(!layerIds.length||layerIds.length>8)throw Error(t('Choose 1–8 visible material layers.'))
   if(seedToggle.checked&&!seeds.length)throw Error(t('Click at least one seed pixel, or turn off connected seeds.'))
   const args={assetId:asset.id,layerIds,colors,...(seedToggle.checked?{seeds:structuredClone(seeds)}:{}),combine:combine.value}
   const r=await api('material_masks.preview',{...args,expectedVersion:version});verify();if(!dialog.open)return
   showPicture(maskPictures,r.result.data,'Material mask overlay',asset.width,asset.height,Math.max(asset.width,asset.height)<=64?3:1)
   maskReview=r.result.selectedPixels>0?{...args,fingerprint:r.result.fingerprint,expectedVersion:r.version}:null;saveMask.disabled=!maskReview
   status.textContent=t('Selected: {selected}. Candidate: {candidate}. Protected: {protected}.',{selected:r.result.selectedPixels,candidate:r.result.candidatePixels,protected:r.result.protectedPixels})
 }))
 async function refreshMasks(selectedId){
   const r=await api('material_masks.list',{assetId:asset.id});verify();masks=r.result.masks??[]
   savedSelect.replaceChildren(new Option(t('Choose saved material mask'),''),...masks.map(m=>new Option(m.name+' · '+m.pixels+' px',m.id)))
   if(selectedId&&masks.some(m=>m.id===selectedId))savedSelect.value=selectedId
   activateMask.disabled=!savedSelect.value;removeMask.disabled=!savedSelect.value
 }
 const saveMask=button('Save reviewed mask',()=>safe(async()=>{
   if(!maskReview)return;verify();if(!maskName.value.trim())throw Error(t('Enter a material mask name.'))
   const args={...maskReview,name:maskName.value.trim()};const result=await change('material_masks.save',args);version=getVersion();maskReview=null;saveMask.disabled=true
   await refreshMasks(result.maskId??result.mask?.id??result.id);status.textContent=t('Material mask saved. Activate it to use as the editable canvas selection.')
 }));saveMask.className='primary';saveMask.disabled=true
 const activateMask=button('Activate mask selection',()=>safe(async()=>{
   verify();if(!savedSelect.value)return
   await change('material_masks.activate',{assetId:asset.id,maskId:savedSelect.value,expectedVersion:version});version=getVersion();activeSelection=true;dirtyMask();updateSelectionInfo();status.textContent=t('Material mask is active as the editable canvas selection.')
 }));activateMask.disabled=true
 const removeMask=button('Remove saved mask',()=>safe(async()=>{
   verify();if(!savedSelect.value)return
   await change('material_masks.remove',{assetId:asset.id,maskId:savedSelect.value,expectedVersion:version});version=getVersion();dirtyMask();await refreshMasks();status.textContent=t('Saved material mask removed.')
 }));removeMask.disabled=true
 savedSelect.onchange=()=>{activateMask.disabled=removeMask.disabled=!savedSelect.value}
 const clearSeeds=button('Clear seed pixels',()=>{seeds=[];maskView.mark([]);seedInfo.textContent=t('Seed pixels: {count}.',{count:0});dirtyMask()})
 for(const node of [chooseMaskColors,seedToggle,combine,maskLayerList]){node.addEventListener('input',dirtyMask);node.addEventListener('change',dirtyMask)}
 chooseMaskColors.addEventListener('change',()=>{brushColors.value=chooseMaskColors.value;dirtyBrush()})
 seedToggle.addEventListener('change',()=>{maskView.mark(seedToggle.checked?seeds:[]);seedInfo.textContent=t('Seed pixels: {count}.',{count:seedToggle.checked?seeds.length:0})})
 const sourceOptions=assets.filter(a=>a.layers.some(l=>sourceLayer(a,l)))
 const stampAsset=select(sourceOptions.map(a=>[a.id,a.name]),sourceOptions.find(a=>a.id!==asset.id)?.id??asset.id),stampLayer=select([])
 const sx=num(0,0,255),sy=num(0,0,255),sw=num(8,1,32),sh=num(8,1,32)
 const spacing=num(6,1,64),rotation=select([['0','0°'],['90','90°'],['180','180°'],['270','270°']],'0'),variation=select([['fixed','Fixed orientation'],['mirror-x','Horizontal mirror variation'],['mirror-xy','Both-axis mirror variation']],'fixed'),seed=num(0,0,2147483647),margin=num(1,0,3),brushColors=txt('')
 const sourceStamp=nativeView((x,y)=>{sx.value=x;sy.value=y;syncRect();dirtyBrush()},'Native stamp source')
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
 stampAsset.onchange=()=>safe(async()=>{dirtyBrush();chooseStampAsset();await loadStamp()});stampLayer.onchange=()=>safe(async()=>{dirtyBrush();await loadStamp()})
 for(const node of [sx,sy,sw,sh])node.addEventListener('input',()=>{syncRect();dirtyBrush()})
 for(const node of [spacing,rotation,variation,seed,margin,brushColors]){node.addEventListener('input',dirtyBrush);node.addEventListener('change',dirtyBrush)}
 const undoPoint=button('Remove last path point',()=>{points.pop();targetView.mark(points);pathInfo.textContent=t('Path points: {count}.',{count:points.length});dirtyBrush()})
 const clearPath=button('Clear stamp path',()=>{points=[];targetView.mark(points);pathInfo.textContent=t('Path points: {count}.',{count:0});dirtyBrush()})
 const previewBrush=button('Preview material stamp',()=>safe(async()=>{
   dirtyBrush();verify();if(!activeSelection)throw Error(t('Activate a material selection first.'))
   if(!points.length)throw Error(t('Click the target image to place stamp path points.'))
   if(![sx,sy,sw,sh,spacing,seed,margin].every(n=>n.reportValidity()))return
   const baseColors=parseColors(brushColors.value);if(!baseColors.length||baseColors.length>16||baseColors.some(c=>!rgb(c)))throw Error(t('Choose up to 16 exact base colors.'))
   const args={assetId:asset.id,layerId:layer.id,baseColors,sourceAssetId:stampAsset.value,sourceLayerId:stampLayer.value,sourceRect:rect(),points:structuredClone(points),spacing:spacing.valueAsNumber,rotation:Number(rotation.value),variation:variation.value,seed:seed.valueAsNumber,margin:margin.valueAsNumber}
   const r=await api('material_brush.preview',{...args,expectedVersion:version});verify();if(!dialog.open)return
   const before=showPicture(brushPictures,r.result.before,'Original appearance',asset.width,asset.height),after=showPicture(brushPictures,r.result.after,'Effect preview',asset.width,asset.height)
   const zoom=select([['1','1×'],['2','2×'],['4','4×']],'1');zoom.onchange=()=>{for(const img of [before,after]){img.style.width=asset.width*Number(zoom.value)+'px';img.style.height=asset.height*Number(zoom.value)+'px'}};brushPictures.append(field('Material stamp preview zoom',zoom))
   brushReview=r.result.changed?{...args,fingerprint:r.result.fingerprint,expectedVersion:r.version}:null;applyBrush.disabled=!brushReview
   status.textContent=t(r.result.changed?'Material stamp preview ready. Review before applying one Undo.':'No selected interior material pixels would change')+' '+t('Pixels changed: {count}',{count:r.result.metrics?.changedPixels??'—'})
 }))
 const applyBrush=button('Apply material stamp',()=>safe(async()=>{
   if(!brushReview)return;verify();const args=brushReview;brushReview=null;applyBrush.disabled=true
   await change('material_brush.apply',args);version=getVersion();dialog.close()
 }));applyBrush.className='primary';applyBrush.disabled=true
 const tabMask=button('1. Material mask',()=>showStep('mask')),tabBrush=button('2. Material stamp',()=>showStep('brush'))
 function showStep(step){maskStep.hidden=step!=='mask';brushStep.hidden=step!=='brush';tabMask.classList.toggle('primary',step==='mask');tabBrush.classList.toggle('primary',step==='brush');status.textContent='';if(step==='brush')updateSelectionInfo()}
 const tabBar=el('div');tabBar.className='modular-part-actions';tabBar.append(tabMask,tabBrush)
 const maskActions=el('div');maskActions.className='modular-part-actions';maskActions.append(previewMask,saveMask)
 const useActions=el('div');useActions.className='modular-part-actions';useActions.append(activateMask,removeMask)
 maskStep.append(el('h3','Define a material area'),el('p','Click exact opaque source pixels to collect RGB colors and optional connected seeds. This is a deterministic mask, not object recognition.'),maskZoom.field,maskView.outer,el('strong','Material layers'),maskLayerList,field('Exact material colors',chooseMaskColors),toggle('Use connected seed pixels',seedToggle),seedInfo,clearSeeds,field('Selection update',combine),field('Material mask name',maskName),maskActions,maskPictures,field('Saved material masks',savedSelect),useActions)
 brushStep.append(el('h3','Stamp native material details'),selectionInfo,el('p','Choose an editable raster stamp from your asset library. Transparent pixels in the native crop leave the target untouched. Create stamps using the normal canvas tools.'),field('Stamp source asset',stampAsset),field('Stamp source layer',stampLayer),stampZoom.field,sourceStamp.outer,group(field('Crop X (px)',sx),field('Crop Y (px)',sy),field('Crop width (px)',sw),field('Crop height (px)',sh)),field('Exact material colors',brushColors),targetZoom.field,targetView.outer,el('p','Click target pixels to define a path. Native dabs repeat at the chosen spacing; the preview shows actual output.'),pathInfo,undoPoint,clearPath,group(field('Stamp spacing (px)',spacing),field('Stamp rotation',rotation),field('Stamp variation',variation),field('Seed',seed),field('Contour margin (px)',margin)),previewBrush,applyBrush,brushPictures)
 const header=el('header');header.className='modular-header';header.append(el('h2','Material brush studio'),button('Close',()=>dialog.close()))
 work.append(tabBar,maskStep,brushStep,status);dialog.append(header,el('p',layer.name),work)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal()
 seedInfo.textContent=t('Seed pixels: {count}.',{count:0});pathInfo.textContent=t('Path points: {count}.',{count:0});showStep(activeSelection?'brush':'mask');chooseStampAsset()
 safe(async()=>{verify();const {result}=await api('render.preview',{assetId:asset.id});verify();if(!dialog.open)return
   maskView.set(result.data,asset.width,asset.height,Number(maskZoom.z.value));targetView.set(result.data,asset.width,asset.height,Number(targetZoom.z.value))
   await maskView.img.decode();if(!dialog.open)return;sampleCanvas.getContext('2d').drawImage(maskView.img,0,0);await loadStamp();await refreshMasks();updateSelectionInfo()
 })
}
