import {t as translate,errorText} from './i18n.js'
import {supportsDetailContrast} from './detail-contrast-panel.js'
export const supportsReferencePlane=(a,l)=>supportsDetailContrast(a,l)&&!a.approved&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!l.hasNativeContour
export function openReferencePlane({asset,layer,api,change,sameTarget,getVersion,t=translate}){
 if(!supportsReferencePlane(asset,layer))return
 const el=(tag,key,params)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,params);return n}
 const modal=el('dialog'),work=el('section'),fields=el('div'),guides=el('div'),pictures=el('div'),status=el('p'),metrics=el('div')
 modal.className='modular-dialog reference-plane-dialog';modal.setAttribute('aria-label',t('Project one visible flat face'));modal.style.cssText='width:min(800px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
 status.setAttribute('role','status');fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr));gap:8px';pictures.style.cssText='display:flex;flex-wrap:wrap;gap:12px;min-width:0'
 let ready=false,busy=false,review=null,version=null,source
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.onclick=fn;return n}
 const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0;max-width:100%';n.setAttribute('aria-label',t(key));l.append(n);return l}
 const checkField=(key,input)=>{const l=field(key,input);l.style.cssText='display:flex;align-items:center;flex-direction:row;gap:8px;min-height:44px';input.style.cssText='width:20px;height:20px;flex:0 0 20px';l.prepend(input);return l}
 const number=(key,value,max,min=0)=>{const n=el('input');Object.assign(n,{type:'number',step:1,min,max,value,required:true});n.style.cssText='min-height:44px;width:100%;box-sizing:border-box';n.oninput=()=>{invalidate();drawGuide()};fields.append(field(key,n));return n}
 const sx=number('Face source X',0,asset.width-1),sy=number('Face source Y',0,asset.height-1),w=number('Face source width',Math.min(asset.width,8),asset.width,2),h=number('Face source height',Math.min(asset.height,8),asset.height,2)
 const tlx=number('Target top-left X',0,asset.width),tly=number('Target top-left Y',0,asset.height),trx=number('Target top-right X',Math.min(asset.width,8),asset.width),try_=number('Target top-right Y',0,asset.height),blx=number('Target bottom-left X',0,asset.width),bly=number('Target bottom-left Y',Math.min(asset.height,8),asset.height)
 const declared=el('input');declared.type='checkbox';declared.onchange=()=>invalidate()
 const silhouette=el('input');silhouette.type='checkbox';silhouette.onchange=()=>invalidate()
 const accepted=el('input');accepted.type='checkbox';accepted.onchange=sync
 const confirm=checkField('I reviewed the texel loss and spatial metadata',accepted);confirm.hidden=true
 const zoom=el('select');for(const z of [1,2,4])zoom.append(new Option(z+'×',String(z)));zoom.value='2';zoom.onchange=()=>{drawGuide();resize()};zoom.style.cssText='min-height:44px;width:100%;min-width:0'
 const pins=el('input');pins.type='text';pins.autocomplete='off';pins.inputMode='text';pins.style.cssText='min-height:44px;width:100%;box-sizing:border-box';pins.oninput=()=>{invalidate();drawGuide()}
 const pick=el('select');for(const [v,key] of [['source','Face source origin'],['tl','Target top-left'],['tr','Target top-right'],['bl','Target bottom-left'],['pin','Toggle preserved source column']])pick.append(new Option(t(key),v));pick.style.cssText='min-height:44px;width:100%;min-width:0'
 const val=n=>n.valueAsNumber
 function readPins(){const raw=pins.value.trim();if(!raw)return [];if(!/^\d+(?:\s*,\s*\d+)*$/.test(raw))throw Error(t('Enter ascending unique integer source X columns, separated by commas.'));const xs=raw.split(',').map(Number);if(xs.length>256||xs.some((x,i)=>!Number.isSafeInteger(x)||(i>0&&xs[i-1]>=x)))throw Error(t('Enter ascending unique integer source X columns, separated by commas.'));if(xs.some(x=>x<val(sx)||x>=val(sx)+val(w)))throw Error(t('Preserved columns must lie inside the source rectangle.'));return xs}
 function sync(){preview.disabled=busy||!ready||!declared.checked;save.disabled=busy||!review||!accepted.checked}
 function invalidate(){review=null;accepted.checked=false;confirm.hidden=true;pictures.replaceChildren();metrics.replaceChildren();status.textContent='';sync()}
 async function verify(){if(!modal.open||!sameTarget()||await getVersion()!==version)throw Error(t('Plane source changed. Reopen the projection panel.'))}
 async function run(fn){if(busy||!modal.open)return;busy=true;work.inert=true;modal.setAttribute('aria-busy','true');sync();try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy');sync()}}
 function drawGuide(){
  guides.replaceChildren();if(!source)return
  const z=Number(zoom.value),scroll=el('div'),box=el('div'),im=el('img');scroll.style.cssText='overflow:auto;max-width:100%;border:1px solid #716d76';box.style.cssText=`position:relative;width:${asset.width*z}px;height:${asset.height*z}px;overflow:hidden`
  im.src='data:image/png;base64,'+source;im.alt=t('Plane source and target anchors');im.style.cssText='display:block;width:100%;height:100%;image-rendering:pixelated;background:#455047;cursor:crosshair'
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${asset.width} ${asset.height}`);svg.style.cssText='pointer-events:none;position:absolute;inset:0;width:100%;height:100%'
  const rect=document.createElementNS(ns,'rect');for(const [k,v] of Object.entries({x:val(sx),y:val(sy),width:val(w),height:val(h),fill:'none',stroke:'#f6cb7a','stroke-width':.6}))rect.setAttribute(k,v);svg.append(rect)
  const points=[[val(tlx),val(tly)],[val(trx),val(try_)],[val(trx)+val(blx)-val(tlx),val(try_)+val(bly)-val(tly)],[val(blx),val(bly)]]
  if(points.flat().every(Number.isFinite)){const poly=document.createElementNS(ns,'polygon');poly.setAttribute('points',points.map(p=>p.join(',')).join(' '));poly.setAttribute('stroke','#59e1ea');poly.setAttribute('stroke-width','.7');poly.setAttribute('fill','none');svg.append(poly)}
  try{for(const x of readPins()){const line=document.createElementNS(ns,'line');for(const [k,v] of Object.entries({x1:x+.5,x2:x+.5,y1:val(sy),y2:val(sy)+val(h),stroke:'#9ff2a1','stroke-width':.75,'stroke-dasharray':'1.5 1'}))line.setAttribute(k,v);svg.append(line)}}catch{}
  im.onclick=e=>{const b=im.getBoundingClientRect(),[x,y]=[Math.round((e.clientX-b.left)*asset.width/b.width),Math.round((e.clientY-b.top)*asset.height/b.height)],pair={source:[sx,sy],tl:[tlx,tly],tr:[trx,try_],bl:[blx,bly]}[pick.value];if(pick.value==='pin'){try{const px=Math.floor((e.clientX-b.left)*asset.width/b.width),py=Math.floor((e.clientY-b.top)*asset.height/b.height);if(px<val(sx)||px>=val(sx)+val(w)||py<val(sy)||py>=val(sy)+val(h))throw Error(t('Preserved columns must lie inside the source rectangle.'));const xs=readPins();pins.value=(xs.includes(px)?xs.filter(v=>v!==px):[...xs,px].sort((a,b)=>a-b)).join(', ');invalidate();drawGuide()}catch(e){invalidate();status.textContent=errorText(e)}return}pair[0].value=Math.max(0,Math.min(Number(pair[0].max),x));pair[1].value=Math.max(0,Math.min(Number(pair[1].max),y));invalidate();drawGuide()}
  box.append(im,svg);scroll.append(box);guides.append(el('p','Gold: source rectangle · cyan: target edges · green: preserved source columns (guides only)'),scroll)
 }
 function picture(data,key,mask){
  const f=el('figure'),sc=el('div'),im=el('img');f.style.cssText='margin:0;max-width:100%;min-width:0';sc.style.cssText='max-width:100%;overflow:auto;border:1px solid #716d76';im.src='data:image/png;base64,'+data;im.alt=t(key);im.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#455047'
  if(mask){
   const frame=el('div'),overlay=el('div');frame.style.cssText='position:relative;width:max-content';overlay.setAttribute('aria-hidden','true');overlay.dataset.lostSourceMask='true';overlay.style.cssText='position:absolute;inset:0;background:#ff5b4e;opacity:.9;pointer-events:none;mask-size:100% 100%;mask-repeat:no-repeat;image-rendering:pixelated';overlay.style.maskImage='url("data:image/png;base64,'+mask+'")';frame.append(im,overlay);sc.append(frame)
  }else sc.append(im)
  f.append(el('figcaption',key),sc);pictures.append(f)
 }
 function resize(){for(const im of pictures.querySelectorAll('img')){im.style.width=asset.width*Number(zoom.value)+'px';im.style.height=asset.height*Number(zoom.value)+'px'}}
 const preview=button('Preview visible plane projection',()=>void run(async()=>{
  await verify();invalidate();if(!declared.checked)return
  if(![sx,sy,w,h,tlx,tly,trx,try_,blx,bly].every(n=>n.reportValidity()&&Number.isInteger(val(n))))throw Error(t('Enter valid native rectangle coordinates.'))
  const args={assetId:asset.id,layerId:layer.id,planar:true,sourceRect:{x:val(sx),y:val(sy),width:val(w),height:val(h)},target:[[val(tlx),val(tly)],[val(trx),val(try_)],[val(blx),val(bly)]],expectedVersion:version}
  if(silhouette.checked)args.preserveSilhouette=true
  const selected=readPins();if(selected.length){if(selected.length>val(trx)-val(tlx))throw Error(t('Select no more preserved columns than the target width.'));args.preserveColumns=selected}
  const {result:r,version:v}=await api('reference_plane.preview',{...args,includeLostMask:true});await verify();if(v!==version)throw Error(t('Plane source changed. Reopen the projection panel.'))
  picture(r.before,'Original visible face');picture(r.after,'Projected visible face');picture(r.changedMask,'Changed pixel mask');if(r.lostMask)picture(r.before,'Lost source pixels',r.lostMask);resize()
  const m=r.metrics;metrics.append(el('p','Source texels: {source} · projected: {target} · dropped: {lost}',{source:m.sourceTexels,target:m.projectedTexels,lost:m.droppedSourceTexels}),el('p','Colors: {before} → {after}; entire colors lost: {count}',{before:m.sourceColors,after:m.projectedColors,count:m.entireColorsLost}),el('p','Rare color texels lost: {count}',{count:m.rareColorTexelsLost}),el('p','Changed pixels: {count}',{count:m.changedPixels}))
  if(r.structure){const q=r.structure;metrics.append(el('p','Preserved source X: {columns} · texels preserved: {texels}',{columns:q.preserveColumns.join(', '),texels:q.preservedTexelCount}),el('p','Retained source X ({count}): {columns}',{count:q.retainedColumns.length,columns:q.retainedColumns.join(', ')||'—'}),el('p','Dropped source X ({count}): {columns}',{count:q.droppedColumns.length,columns:q.droppedColumns.join(', ')||'—'}));metrics.style.overflowWrap='anywhere'}
  if(r.silhouette){const q=r.silhouette;metrics.append(el('p','Preserved silhouette: {opaque} opaque · {transparent} transparent texels · {components} components · {holes} enclosed holes',{opaque:q.sourceOpaqueTexels,transparent:q.sourceTransparentTexels,components:q.sourceComponents,holes:q.sourceEnclosedHoles}))}
  if(m.droppedSourceTexels>0){const loss=el('p','Compression discards source texels. Review small details at native resolution.');loss.setAttribute('role','alert');metrics.append(loss)}
  if(r.metadataNeedsReview){const msg=el('p','Pivot, anchor, collision and other spatial metadata are not transformed. Review them manually before export.');msg.setAttribute('role','alert');metrics.append(msg)}
  review={...args,fingerprint:r.fingerprint,approved:true};confirm.hidden=false;status.textContent=t('Review the complete preview. Source artwork is unchanged.');sync()
 }))
 const save=button('Save projected editable copy',()=>void run(async()=>{if(!review||!accepted.checked)return;await verify();await change('reference_plane.apply',review,true);modal.close()}));save.className='primary'
 const header=el('div');header.className='modular-header';header.append(el('h2','Project one visible flat face'),button('Close',()=>modal.close()))
 work.append(checkField('I declare this source rectangle is one visible flat face',declared),checkField('Preserve exact silhouette and transparent gaps (no compression)',silhouette),el('p','For isolated openwork flat faces, this option keeps the original width and all genuinely empty gaps. It does not reconstruct curved or hidden geometry.'),fields,field('Preserve source columns (optional)',pins),el('p','Use absolute native source X coordinates, comma-separated, or toggle columns by clicking the guide. Entire selected columns move with the face; these are not protected regions.'),field('Click sets anchor or column',pick),field('Pixel comparison zoom',zoom),guides,preview,status,pictures,metrics,confirm,save)
 modal.append(header,el('p','Choose a fully opaque isolated rectangular face and three integer target edge points. Height stays unchanged; width may compress to 80–100% with bounded shear. No hidden side or full object perspective is reconstructed.'),work)
 modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
 void run(async()=>{version=await getVersion();await verify();source=(await api('render.preview',{assetId:asset.id})).result.data;await verify();drawGuide();ready=true;sync()})
}
