import {t as translate,errorText} from './i18n.js'
import {supportsReferencePlane} from './reference-plane-panel.js'

export function openReferenceRectify({asset,layer,api,change,sameTarget,getVersion,t=translate}){
 if(!supportsReferencePlane(asset,layer))return
 const el=(tag,key,params)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,params);return n}
 const modal=el('dialog'),work=el('section'),fields=el('div'),guides=el('div'),pictures=el('div'),status=el('p'),metrics=el('div')
 modal.className='modular-dialog reference-rectify-dialog';modal.setAttribute('aria-label',t('Rectify one visible flat face'));modal.style.cssText='width:min(800px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
 status.setAttribute('role','status');fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(125px,100%),1fr));gap:8px';pictures.style.cssText='display:flex;flex-wrap:wrap;gap:12px;min-width:0'
 let ready=false,busy=false,review=null,version=getVersion(),source,outputSizes=[]
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.onclick=fn;return n}
 const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0;max-width:100%';n.setAttribute('aria-label',t(key));n.style.cssText='min-height:44px;width:100%;min-width:0;box-sizing:border-box';l.append(n);return l}
 const checkbox=(key)=>{const n=el('input');n.type='checkbox';const l=el('label');l.style.cssText='display:flex;align-items:center;gap:8px;min-height:44px';n.style.cssText='width:20px;height:20px;flex:0 0 20px';l.append(n,el('span',key));return [l,n]}
 const name=el('input');Object.assign(name,{type:'text',value:t('Rectified face'),required:true,maxLength:96});name.oninput=()=>invalidate()
 const numbers=[]
 const number=(key,value,max,min=0)=>{const n=el('input');Object.assign(n,{type:'number',step:1,min,max,value,required:true});n.oninput=()=>{invalidate();drawGuide()};fields.append(field(key,n));numbers.push(n);return n}
 const aw=asset.width,ah=asset.height
 const x0=number('Source top-left X',0,aw),y0=number('Source top-left Y',0,ah),x1=number('Source top-right X',Math.min(8,aw),aw),y1=number('Source top-right Y',0,ah),x2=number('Source bottom-left X',0,aw),y2=number('Source bottom-left Y',Math.min(8,ah),ah)
 const width=number('Rectified width',Math.max(2,Math.min(8,aw)),256,2),height=number('Rectified height',Math.max(2,Math.min(8,ah)),256,2)
 const [declaration,declared]=checkbox('I declare this source is one visible flat face');declared.onchange=()=>invalidate()
 const [confirm,accepted]=checkbox('I reviewed the texel loss and spatial metadata');accepted.onchange=sync;confirm.hidden=true
 const zoom=el('select');for(const z of [1,2,4])zoom.append(new Option(z+'×',String(z)));zoom.value='2';zoom.onchange=()=>{drawGuide();resize()}
 const pick=el('select');for(const [v,key] of [['0','Source top-left'],['1','Source top-right'],['2','Source bottom-left']])pick.append(new Option(t(key),v));pick.onchange=drawGuide
 const val=n=>n.valueAsNumber,anchors=()=>[[val(x0),val(y0)],[val(x1),val(y1)],[val(x2),val(y2)]]
 function sync(){preview.disabled=busy||!ready||!declared.checked;save.disabled=busy||!review||!accepted.checked}
 function invalidate(){review=null;accepted.checked=false;confirm.hidden=true;pictures.replaceChildren();metrics.replaceChildren();status.textContent='';outputSizes=[];sync()}
 function verify(){if(!modal.open||!sameTarget()||getVersion()!==version)throw Error(t('Rectification source changed. Reopen the panel.'))}
 async function run(fn){if(busy||!modal.open)return;busy=true;work.inert=true;modal.setAttribute('aria-busy','true');sync();try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy');sync()}}
 function drawGuide(){
  guides.replaceChildren();if(!source)return
  const z=Number(zoom.value),scroll=el('div'),box=el('div'),im=el('img');scroll.style.cssText='overflow:auto;max-width:100%;border:1px solid #716d76';box.style.cssText=`position:relative;width:${aw*z}px;height:${ah*z}px;overflow:hidden`
  im.src='data:image/png;base64,'+source;im.alt=t('Rectification source and edge anchors');im.style.cssText='display:block;width:100%;height:100%;image-rendering:pixelated;background:#455047;cursor:crosshair'
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox',`0 0 ${aw} ${ah}`);svg.style.cssText='pointer-events:none;position:absolute;inset:0;width:100%;height:100%'
  const [a,b,c]=anchors(),d=[b[0]+c[0]-a[0],b[1]+c[1]-a[1]]
  if([a,b,c,d].flat().every(Number.isFinite)){
   const poly=document.createElementNS(ns,'polygon');poly.setAttribute('points',[a,b,d,c].map(p=>p.join(',')).join(' '));poly.setAttribute('stroke','#59e1ea');poly.setAttribute('stroke-width','.6');poly.setAttribute('fill','none');svg.append(poly)
   for(const [i,[x,y]] of [a,b,c,d].entries()){const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx',x);circle.setAttribute('cy',y);circle.setAttribute('r',Math.max(.8,3/z));circle.setAttribute('fill',i===Number(pick.value)?'#f6cb7a':'#59e1ea');svg.append(circle)}
  }
  im.onclick=e=>{const b=im.getBoundingClientRect(),[x,y]=[Math.round((e.clientX-b.left)*aw/b.width),Math.round((e.clientY-b.top)*ah/b.height)],pair=[[x0,y0],[x1,y1],[x2,y2]][Number(pick.value)];pair[0].value=Math.max(0,Math.min(aw,x));pair[1].value=Math.max(0,Math.min(ah,y));invalidate();drawGuide()}
  box.append(im,svg);scroll.append(box);guides.append(el('p','Cyan: rectification edges · gold: selected corner (click the image or enter coordinates).'),scroll)
 }
 function picture(data,key,w,h){const f=el('figure'),sc=el('div'),im=el('img');f.style.cssText='margin:0;max-width:100%;min-width:0';sc.style.cssText='max-width:100%;overflow:auto;border:1px solid #716d76';im.src='data:image/png;base64,'+data;im.alt=t(key);im.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#455047';sc.append(im);f.append(el('figcaption',key),sc);pictures.append(f);outputSizes.push([im,w,h])}
 function resize(){for(const [im,w,h] of outputSizes){im.style.width=w*Number(zoom.value)+'px';im.style.height=h*Number(zoom.value)+'px'}}
 const preview=button('Preview visible face rectification',()=>void run(async()=>{
  verify();invalidate();if(!declared.checked)return
  if(![name,...numbers].every(n=>n.reportValidity())||!numbers.every(n=>Number.isInteger(val(n))))throw Error(t('Enter a name and valid native pixel coordinates.'))
  const args={assetId:asset.id,layerId:layer.id,name:name.value.trim(),planar:true,source:anchors(),output:{width:val(width),height:val(height)},expectedVersion:version}
  const {result:r,version:v}=await api('reference_rectify.preview',args);verify();if(v!==version)throw Error(t('Rectification source changed. Reopen the panel.'))
  picture(r.before,'Original visible face',aw,ah);picture(r.after,'Rectified visible face',args.output.width,args.output.height);picture(r.sourceMask,'Selected source pixels',aw,ah);picture(r.lostMask,'Lost source pixels',aw,ah);resize()
  const m=r.metrics;metrics.append(el('p','Source texels: {source} · projected: {target} · dropped: {lost}',{source:m.sourceTexels,target:m.projectedTexels,lost:m.droppedSourceTexels}),el('p','Distinct source texels sampled: {count} · duplicated: {duplicate}',{count:m.distinctSourceTexelsSampled,duplicate:m.duplicatedSourceTexels}),el('p','Colors: {before} → {after}; entire colors lost: {count}',{before:m.sourceColors,after:m.projectedColors,count:m.entireColorsLost}),el('p','Rare color texels lost: {count}',{count:m.rareColorTexelsLost}))
  if(m.colorsOutsideProjectPalette>0)metrics.append(el('p','Colors outside project palette: {count}',{count:m.colorsOutsideProjectPalette}))
  if(m.lostColorSummary?.length){
   const list=el('ul')
   for(const c of m.lostColorSummary)list.append(el('li','{color}: {count} source pixels lost',{color:c.color,count:c.lostTexels}))
   metrics.append(list)
   if(m.lostColorOmitted)metrics.append(el('p','Other affected colors: {count}',{count:m.lostColorOmitted}))
  }
  if(r.metadataNeedsReview)metrics.append(el('p','New asset: review pivot, anchors and collision manually before game export.'))
  review={...args,fingerprint:r.fingerprint,approved:true};confirm.hidden=false;status.textContent=t('Review the complete preview. Source artwork is unchanged.');sync()
 }))
 const save=button('Save rectified editable copy',()=>void run(async()=>{if(!review||!accepted.checked)return;verify();await change('reference_rectify.apply',review,true);modal.close()}));save.className='primary'
 const header=el('div');header.className='modular-header';header.append(el('h2','Rectify one visible flat face'),button('Close',()=>modal.close()))
 work.append(field('New asset name',name),declaration,fields,field('Click sets source corner',pick),field('Pixel comparison zoom',zoom),guides,preview,status,pictures,metrics,confirm,save)
 modal.append(header,el('p','Mark top-left, top-right and bottom-left integer pixel edges of one visible planar parallelogram. The fourth corner is derived. Choose the output rectangle size; hidden geometry and lighting are not inferred.'),work)
 modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
 void run(async()=>{verify();const r=await api('render.preview',{assetId:asset.id,layerId:layer.id});verify();if(r.version!==version)throw Error(t('Rectification source changed. Reopen the panel.'));source=r.result.data;drawGuide();ready=true;sync()})
}
