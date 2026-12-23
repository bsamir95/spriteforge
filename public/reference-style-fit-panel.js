import {t as translate,errorText} from './i18n.js'

const supportsReferenceFrame=a=>!!a&&a.frames?.length>=1&&a.width<=2048&&a.height<=2048&&a.width*a.height<=4194304
export const supportsReferenceStyleFit=a=>supportsReferenceFrame(a)&&a.frames.length===1
export function openReferenceStyleFit({asset,assets=[],api,sameTarget,getVersion,t=translate}){
 if(!supportsReferenceStyleFit(asset))return
 const el=(tag,key,params)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,params);return n}
 const modal=el('dialog'),work=el('section'),status=el('p'),readout=el('div'),pictures=el('div')
 modal.className='modular-dialog reference-style-fit-dialog';modal.setAttribute('aria-label',t('Inspect project style fit'))
 modal.style.cssText='width:min(760px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box;overflow-wrap:anywhere'
 work.className='modular-work';work.style.minWidth='0';status.setAttribute('role','status')
 readout.className='style-fit-metrics';pictures.className='refinement-pictures'
 const input=(key)=>{const n=el('input');n.type='text';n.maxLength=96;n.placeholder=t('Unknown (not observed)');n.setAttribute('aria-label',t(key));n.style.cssText='width:100%;min-height:44px;box-sizing:border-box';return n}
 const perspective=input('Declared source perspective (optional)'),lighting=input('Declared source lighting (optional)')
 const ref=el('select');ref.style.cssText='width:100%;min-width:0;min-height:44px'
 ref.append(new Option(t('No scale comparison'),''),...assets.filter(a=>a.id!==asset.id&&supportsReferenceFrame(a)).map(a=>new Option(a.name+' · '+a.width+'×'+a.height,a.id)))
 const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0;max-width:100%';n.setAttribute('aria-label',t(key));l.append(n);return l}
 const refFrame=el('input');refFrame.type='number';refFrame.min=0;refFrame.max=0;refFrame.step=1;refFrame.value=0;refFrame.required=true;refFrame.style.cssText='width:100%;min-height:44px;box-sizing:border-box'
 const frameField=field('Comparison frame index',refFrame);frameField.hidden=true
 const controls=el('div');controls.style.cssText='display:grid;gap:6px;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));margin:10px 0'
 controls.append(field('Declared source perspective (optional)',perspective),field('Declared source lighting (optional)',lighting),field('Compare scale against asset',ref),frameField)
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.cssText='min-height:44px;white-space:normal';n.onclick=fn;return n}
 const source=el('img'),reference=el('img');source.alt=t('Source artwork at native scale');reference.alt=t('Comparison artwork at native scale')
 const figure=(img,key)=>{const f=el('figure'),scroll=el('div');scroll.className='refinement-image-scroll';f.append(el('figcaption',key),scroll);scroll.append(img);return f}
 const sourceFig=figure(source,'Source artwork at native scale'),refFig=figure(reference,'Comparison artwork at native scale')
 sourceFig.hidden=true;refFig.hidden=true;pictures.append(sourceFig,refFig)
 const zoom=el('select');for(const n of [1,2,4,8])zoom.append(new Option(n+'×',String(n)));zoom.value='1'
 const resize=()=>{for(const im of [source,reference])if(im.naturalWidth){im.style.width=im.naturalWidth*Number(zoom.value)+'px';im.style.height=im.naturalHeight*Number(zoom.value)+'px'}}
 zoom.onchange=resize;source.onload=resize;reference.onload=resize
 let busy=false,reviewVersion=null
 const verify=()=>{if(!modal.open||!sameTarget()||getVersion()!==reviewVersion)throw Error(t('Source changed; reopen style fit inspection.'))}
 const invalidate=()=>{readout.replaceChildren();refFig.hidden=true;reference.removeAttribute('src');status.textContent=t('Review the current declarations and project data.')}
 perspective.oninput=lighting.oninput=refFrame.oninput=invalidate
 ref.onchange=()=>{const a=assets.find(a=>a.id===ref.value);refFrame.max=Math.max(0,(a?.frames?.length??1)-1);refFrame.value=0;frameField.hidden=!a||a.frames.length<=1;invalidate()}
 const fmt=n=>typeof n==='number'?String(n):'–'
 const box=b=>b?b.w+'×'+b.h+' · '+b.x+', '+b.y:t('No visible artwork')
 const size=b=>b?fmt(b.width)+'×'+fmt(b.height):'–'
 const labelStatus=s=>t(({match:'Matches target label',mismatch:'Differs from target label',unknown:'Unknown (not observed)'})[s]??s)
 function section(key,items){
  const s=el('section');s.style.cssText='min-width:0;border-top:1px solid var(--line);padding:8px 0';s.append(el('h3',key))
  const list=el('dl');list.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:5px 10px;margin:0'
  for(const [k,v,ident] of items){
   const dt=el('dt',k),dd=el('dd');dd.textContent=String(v);dd.style.cssText='margin:0;overflow-wrap:anywhere';if(ident)dd.dataset.fitField=ident
   list.append(dt,dd)
  }s.append(list);return s
 }
 const warningText={
  'empty-visible-artwork':'No visible artwork','partial-alpha-present':'Partial alpha is present; inspect edges.',
  'colors-outside-locked-palette':'Some visible colors are outside the locked palette.',
  'colors-outside-project-palette':'Some visible colors are outside the project palette.','palette-distance-not-measured':'Perceptual palette distance was not measured.',
  'recorded-pixelScale-mismatch':'Recorded pixel scale differs from project metadata.','recorded-tileSize-mismatch':'Recorded tile size differs from project metadata.',
  'recorded-worldScale-mismatch':'Recorded world scale differs from project metadata.',
  'perspective-unknown':'Source perspective is not observed.','perspective-mismatch':'Declared perspective differs from project.',
  'lighting-unknown':'Source lighting is not observed.','lighting-mismatch':'Declared lighting differs from project.',
  'ambiguous-exact-grid':'Several exact grid factors fit; no automatic resize.','possible-integer-upscale':'A possible integer upscale was detected.',
  'reference-bounds-unavailable':'Comparison bounds are unavailable.'}
 function show(r){
  const n=r.native,p=r.palette,d=p.distance,project=r.project,recorded=r.recorded,dec=r.declarations,g=r.grid,s=r.scale
  const heading=el('strong','Human visual review required');heading.dataset.fitField='status'
  readout.replaceChildren(heading,section('Native raster evidence',[
   ['Canvas size',n.width+'×'+n.height,'canvas'],['Visible bounds',box(n.bounds),'bounds'],
   ['Visible pixels',n.visiblePixels,'visible'],['Partial alpha pixels',n.partialAlphaPixels,'partialAlpha'],['Transparent pixels',n.transparentPixels,'transparent'],
   ['Distinct visible RGB colors',n.visibleColors,'visibleColors']]),
   section('Project palette evidence',[
    ['Project palette',p.paletteColors+' · '+t(p.locked?'Locked':'Unlocked'),'palette'],['Palette membership',p.membershipRatio===null?'–':fmt(Math.round(p.membershipRatio*10000)/100)+'%','membership'],
    ['Visible pixels outside palette',p.outsidePixels,'outsidePixels'],['Visible colors outside palette',p.outsideColors,'outsideColors'],
    ['Mean / P95 / max OKLab distance',d.status==='measured'?[d.mean,d.p95,d.max].map(fmt).join(' / '):t('Not measured'),'distance']]),
   section('Scale evidence',[
    ['Project tile / pixel / world scale',[project.tileSize,project.pixelScale,project.worldScale].join(' / '),'projectScale'],
    ['Visible bounds in tile cells',size(s.boundsInTileCells),'tileCells'],
    ...(s.reference?[['Comparison frame index',s.reference.frame,'refFrame'],['Comparison visible bounds',box(s.reference.bounds),'refBounds'],['Width / height ratio to comparison',size(s.reference.ratio),'ratio']]:[])]),
   section('Exact grid evidence',[
    ['Exact grid candidates',g.candidates.length?g.candidates.map(c=>c.scale+'×').join(', '):t('None established'),'grid'],
    ['Grid review status',t(({ambiguous:'Ambiguous grid factors',candidate:'Possible integer grid',abstain:'No exact grid established'})[g.status]??g.status),'gridStatus']]),
   section('Recorded style metadata only',[
    ['Recorded perspective',recorded.perspective??'–','recordedPerspective'],['Recorded tile / pixel / world scale',[recorded.tileSize,recorded.pixelScale,recorded.worldScale].map(fmt).join(' / '),'recordedScale']]),
   section('Explicit declarations only',[
    ['Project perspective',project.perspective,'targetPerspective'],['Declared source perspective',dec.perspective.source??t('Unknown (not observed)'),'sourcePerspective'],
    ['Perspective label comparison',labelStatus(dec.perspective.status),'perspectiveStatus'],
    ['Project lighting',project.lighting,'targetLighting'],['Declared source lighting',dec.lighting.source??t('Unknown (not observed)'),'sourceLighting'],
    ['Lighting label comparison',labelStatus(dec.lighting.status),'lightingStatus']]))
  if(d.status==='abstain')readout.append(el('p',d.reason==='distinct-color-budget'?'Too many distinct RGB colors for perceptual distance. Exact membership is still measured.':'Perceptual palette distance was not measured.'))
  const warnings=el('ul');warnings.className='style-fit-warnings'
  for(const w of r.warnings){const item=el('li',warningText[w]??w);item.dataset.fitWarning=w;warnings.append(item)}
  readout.append(warnings,el('p','Measured bounds and palette do not establish artistic quality, actual perspective, or lighting.'))
 }
 async function inspect(){
  if(busy||ref.value&&!refFrame.reportValidity())return;busy=true;review.disabled=true;controls.inert=true;modal.setAttribute('aria-busy','true')
  try{
   reviewVersion=getVersion();verify()
   const args={assetId:asset.id,expectedVersion:reviewVersion,...(ref.value?{referenceAssetId:ref.value,referenceFrame:Number(refFrame.value)}:{}),
    ...(perspective.value.trim()?{sourcePerspective:perspective.value.trim()}:{}),...(lighting.value.trim()?{sourceLighting:lighting.value.trim()}:{} )}
   const result=await api('reference_style.fit',args);verify()
   if(result.version!==reviewVersion)throw Error(t('Source changed; reopen style fit inspection.'))
   const renders=await Promise.all([api('render.preview',{assetId:asset.id,expectedVersion:reviewVersion}),...(ref.value?[api('render.preview',{assetId:ref.value,frame:Number(refFrame.value),expectedVersion:reviewVersion})]:[])])
   verify();if(renders.some(r=>r.version!==reviewVersion))throw Error(t('Source changed; reopen style fit inspection.'))
   source.src='data:image/png;base64,'+renders[0].result.data;sourceFig.hidden=false
   if(renders[1]){reference.src='data:image/png;base64,'+renders[1].result.data;refFig.hidden=false}else refFig.hidden=true
   show(result.result);status.textContent=t('Read-only style evidence. No changes saved.')
  }catch(e){if(modal.open){readout.replaceChildren();sourceFig.hidden=true;refFig.hidden=true;status.textContent=errorText(e)}}
  finally{busy=false;review.disabled=false;controls.inert=false;modal.removeAttribute('aria-busy')}
 }
 const review=button('Review project style fit',inspect),close=button('Close',()=>modal.close())
 work.append(el('h2','Inspect project style fit'),el('p','Perspective and lighting are unknown until you declare them. A declared match is not visual verification.'),
  controls,review,field('Pixel comparison zoom',zoom),status,pictures,readout,close)
 modal.append(work);modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal()
}
