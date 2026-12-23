import {t as translate,errorText} from './i18n.js'
import {supportsDetailContrast} from './detail-contrast-panel.js'
const eligible=(a,l)=>supportsDetailContrast(a,l)&&!a.approved&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId&&!l.hasNativeContour
export const supportsReferenceRepair=(a,l)=>!!a?.hasSelection&&eligible(a,l)
export function openReferenceRepair({asset,layer,assets,api,change,sameTarget,getVersion,t=translate}){
 if(!supportsReferenceRepair(asset,layer))return
 const el=(tag,key,params)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,params);return n}
 const modal=el('dialog'),work=el('section'),fields=el('div'),guides=el('div'),images=el('div'),status=el('p'),metrics=el('div')
 modal.className='modular-dialog reference-repair-dialog';modal.setAttribute('aria-label',t('Repair missing pixels from matching part'));modal.style.cssText='width:min(800px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
 status.setAttribute('role','status');fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr));gap:8px';guides.style.cssText=images.style.cssText='display:flex;flex-wrap:wrap;gap:12px;min-width:0'
 const candidates=(assets??[]).filter(a=>a.width===asset.width&&a.height===asset.height&&a.layers?.some(l=>eligible(a,l)));if(!candidates.some(a=>a.id===asset.id))candidates.unshift(asset)
 let donor=asset,review,busy=false,ready=false,version=null,guideSource,guideTarget,guideMask
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.onclick=fn;return n}
 const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0;max-width:100%';n.setAttribute('aria-label',t(key));l.append(n);return l}
 const sel=(rows,value,change)=>{const n=el('select');n.style.cssText='width:100%;min-width:0;min-height:44px';for(const [v,label] of rows)n.append(new Option(label,v));n.value=value;n.onchange=change;return n}
 const coord=(key,value,min=0)=>{const n=el('input');Object.assign(n,{type:'number',step:1,min,max:256,value,required:true});n.style.cssText='min-height:44px;width:100%;box-sizing:border-box';n.oninput=()=>{invalidate();drawGuides()};fields.append(field(key,n));return n}
 const sx=coord('Donor X',0),sy=coord('Donor Y',0),w=coord('Repair rectangle width',8,1),h=coord('Repair rectangle height',8,1),dx=coord('Destination X',0),dy=coord('Destination Y',0)
 const transform=sel([['translate',t('Translate exactly')],['flipX',t('Reflect horizontally')],['flipY',t('Reflect vertically')]],'translate',()=>invalidate())
 const zoom=sel([['1','1×'],['2','2×'],['4','4×']],'2',()=>{drawGuides();resize()})
 const donorAsset=sel(candidates.map(a=>[a.id,a.name]),asset.id,()=>{donor=candidates.find(a=>a.id===donorAsset.value);fillLayers();invalidate();void run(loadDonor)})
 const donorLayer=sel([],layer.id,()=>{invalidate();drawGuides()})
 function fillLayers(){donorLayer.replaceChildren(...donor.layers.filter(l=>eligible(donor,l)).map(l=>new Option(l.name,l.id)));if(donor.id===asset.id)donorLayer.value=layer.id;donorLayer.value||=(donorLayer.options[0]?.value??'')}
 fillLayers()
 const accepted=el('input');accepted.type='checkbox';accepted.onchange=sync
 const confirm=field('I reviewed the repair and matching context',accepted);confirm.style.cssText='display:flex;align-items:center;flex-direction:row;gap:8px;min-height:44px';accepted.style.cssText='width:20px;height:20px;flex:0 0 20px';confirm.prepend(accepted);confirm.hidden=true
 function sync(){preview.disabled=busy||!ready;save.disabled=busy||!review||!accepted.checked}
 function invalidate(){review=null;accepted.checked=false;confirm.hidden=true;images.replaceChildren();metrics.replaceChildren();status.textContent='';sync()}
 async function verify(){if(!modal.open||!sameTarget()||await getVersion()!==version)throw Error(t('Repair source or selection changed. Reopen the repair panel.'))}
 async function run(fn){if(busy||!modal.open)return;busy=true;work.inert=true;modal.setAttribute('aria-busy','true');sync();try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy');sync()}}
 const val=n=>n.valueAsNumber
 function guidePicture(payload,key,a,x,y){
  if(!payload)return
  const f=el('figure');f.style.cssText='margin:0;min-width:0;max-width:100%'
  const sc=el('div');sc.style.cssText='max-width:100%;overflow:auto;border:1px solid #716d76'
  const box=el('div');box.style.cssText=`position:relative;width:${a.width*Number(zoom.value)}px;height:${a.height*Number(zoom.value)}px;overflow:hidden`
  const im=el('img');im.src='data:image/png;base64,'+payload;im.alt=t(key);im.style.cssText='display:block;width:100%;height:100%;image-rendering:pixelated;background:#455047;cursor:crosshair'
  const rect=el('div');rect.style.cssText=`pointer-events:none;position:absolute;box-sizing:border-box;border:2px solid #f6cb7a;left:${val(x)*Number(zoom.value)}px;top:${val(y)*Number(zoom.value)}px;width:${val(w)*Number(zoom.value)}px;height:${val(h)*Number(zoom.value)}px`
  im.onclick=e=>{const b=im.getBoundingClientRect();x.value=Math.max(0,Math.min(a.width-1,Math.floor((e.clientX-b.left)*a.width/b.width)));y.value=Math.max(0,Math.min(a.height-1,Math.floor((e.clientY-b.top)*a.height/b.height)));invalidate();drawGuides()}
  box.append(im,rect);sc.append(box);f.append(el('figcaption',key),sc);guides.append(f)
 }
 function drawGuides(){guides.replaceChildren();guidePicture(guideSource,'Donor composite (choose top-left)',donor,sx,sy);guidePicture(guideTarget,'Destination composite (choose top-left)',asset,dx,dy);if(guideMask){const f=el('figure'),im=el('img');f.style.cssText='margin:0;max-width:100%;overflow:auto';im.src='data:image/png;base64,'+guideMask;im.alt=t('Active repair selection');im.style.cssText=`display:block;max-width:none;width:${asset.width*Number(zoom.value)}px;height:${asset.height*Number(zoom.value)}px;image-rendering:pixelated;background:#455047`;f.append(el('figcaption','Active repair selection'),im);guides.append(f)}}
 async function loadDonor(){await verify();let {result}=await api('render.preview',{assetId:donor.id});await verify();guideSource=result.data;drawGuides()}
 function picture(data,key){const f=el('figure'),sc=el('div'),im=el('img');f.style.cssText='margin:0;max-width:100%;min-width:0';sc.style.cssText='max-width:100%;overflow:auto;border:1px solid #716d76';im.src='data:image/png;base64,'+data;im.alt=t(key);im.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#455047';sc.append(im);f.append(el('figcaption',key),sc);images.append(f)}
 function resize(){for(const im of images.querySelectorAll('img')){im.style.width=asset.width*Number(zoom.value)+'px';im.style.height=asset.height*Number(zoom.value)+'px'}}
 const preview=button('Preview matching-part repair',()=>void run(async()=>{
  await verify();invalidate();if(![sx,sy,w,h,dx,dy].every(n=>n.reportValidity()&&Number.isInteger(val(n))))throw Error(t('Enter valid native rectangle coordinates.'))
  const args={assetId:asset.id,layerId:layer.id,donorAssetId:donor.id,donorLayerId:donorLayer.value,sourceRect:{x:val(sx),y:val(sy),width:val(w),height:val(h)},destination:{x:val(dx),y:val(dy)},transform:transform.value,expectedVersion:version}
  const {result:r,version:v}=await api('reference_repair.preview',args);await verify();if(v!==version)throw Error(t('Repair source or selection changed. Reopen the repair panel.'))
  picture(r.before,'Material before');picture(r.data,'Material after');picture(r.changedMask,'Changed pixel mask');resize()
  const c=r.counts??{};metrics.append(el('p','Selected: {selected} · added: {added} · unresolved: {unresolved}',{selected:c.selectedPixels,added:c.addedPixels,unresolved:c.unresolvedDonorPixels}),el('p','Context matches: {opaque} opaque, {transparent} transparent · mismatches: {mismatch}',{opaque:c.opaqueContextMatches,transparent:c.transparentContextMatches,mismatch:c.contextMismatches}),el('p','Opaque context support: {percent}%',{percent:Math.round(100*(r.supportRatio??0))}))
  if(r.status==='ready'&&r.canApply){review={...args,fingerprint:r.fingerprint,approved:true};confirm.hidden=false;status.textContent=t('Review the complete preview. Source artwork is unchanged.')}
  else status.textContent=t('Repair refused: {reason}',{reason:t(r.reason??'Insufficient matching context')});sync()
 }))
 const save=button('Save repaired editable copy',()=>void run(async()=>{if(!review||!accepted.checked)return;await verify();await change('reference_repair.apply',review,true);modal.close()}));save.className='primary'
 const header=el('div');header.className='modular-header';header.append(el('h2','Repair missing pixels from matching part'),button('Close',()=>modal.close()))
 work.append(field('Donor sprite',donorAsset),field('Donor layer',donorLayer),fields,field('Matching-part transform',transform),field('Pixel comparison zoom',zoom),guides,preview,status,images,metrics,confirm,save)
 modal.append(header,el('p','Select only missing transparent pixels on the canvas first. Choose a matching donor rectangle and destination with intact surrounding context. Coordinates are native pixels from the top-left; click either image or enter coordinates. Composite guides may include other layers. The repair copies existing donor pixels only; it does not invent geometry.'),work)
 modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
 void run(async()=>{if(!sameTarget())return;version=await getVersion();await verify();guideTarget=(await api('render.preview',{assetId:asset.id})).result.data;guideMask=(await api('render.preview',{assetId:asset.id,selection:true})).result.data;await verify();const im=new Image();im.src='data:image/png;base64,'+guideMask;await im.decode();const canvas=document.createElement('canvas');canvas.width=asset.width;canvas.height=asset.height;const ctx=canvas.getContext('2d');ctx.drawImage(im,0,0);const data=ctx.getImageData(0,0,asset.width,asset.height).data;let x1=asset.width,y1=asset.height,x2=-1,y2=-1;for(let i=0;i<asset.width*asset.height;i++)if(data[i*4+3]){let x=i%asset.width,y=Math.floor(i/asset.width);x1=Math.min(x1,x);y1=Math.min(y1,y);x2=Math.max(x2,x);y2=Math.max(y2,y)}if(x2>=0){dx.value=Math.max(0,x1-2);dy.value=Math.max(0,y1-2);w.value=Math.min(asset.width,x2+3)-val(dx);h.value=Math.min(asset.height,y2+3)-val(dy)}await loadDonor();ready=true;sync()})
}
