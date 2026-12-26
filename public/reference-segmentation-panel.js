import {t as translate,errorText} from './i18n.js'
import {supportsPartSuggestions} from './part-suggestions-panel.js'

export const supportsReferenceSegmentation=(a,l)=>supportsPartSuggestions(a,l)&&!a.buildingConstruction&&!a.terrainPath&&!a.modularComponent&&!a.atlasId
export function openReferenceSegmentation({asset,layer,api,change,sameTarget,getVersion,t=translate}){
  if(!supportsReferenceSegmentation(asset,layer))return
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const field=(key,n,params)=>{const label=el('label');label.className='control';label.textContent=t(key,params);n.setAttribute('aria-label',t(key,params));label.append(n);return label}
  const modal=el('dialog'),body=el('section'),status=el('p'),partsList=el('div'),markInfo=el('p'),metrics=el('div'),pictures=el('div'),marks=el('div'),rows=el('div')
  modal.className='modular-dialog reference-segmentation-dialog';modal.setAttribute('aria-label',t('Separate marked material parts'))
  body.className='modular-work';status.setAttribute('role','status');pictures.className='refinement-pictures'
  marks.className='segmentation-marks';marks.setAttribute('aria-hidden','true');partsList.className='segmentation-parts';metrics.className='segmentation-metrics'
  const source=el('img'),overlay=el('img'),composite=el('img');composite.alt=t('Original unmarked composite');source.alt=t('Source layer for marking parts');overlay.alt=t('Marked part segmentation preview')
  const sample=el('canvas');sample.width=asset.width;sample.height=asset.height
  const figure=(img,key,marked=false)=>{const f=el('figure'),scroll=el('div'),native=el('div');scroll.className='refinement-image-scroll';native.className='segmentation-native';native.append(img);if(marked)native.append(marks);scroll.append(native);f.append(el('figcaption',key),scroll);return {figure:f,native}}
  const A=figure(source,'Source layer for marking parts',true),B=figure(overlay,'Marked part segmentation preview'),C=figure(composite,'Original unmarked composite');pictures.append(A.figure,C.figure,B.figure);B.figure.hidden=true;C.figure.hidden=true
  const zoom=el('select');for(const z of [1,2,4,8])zoom.append(new Option(z+'×',String(z)));zoom.value=Math.max(asset.width,asset.height)<=96?'4':'1'
  const mode=el('select');mode.append(new Option(t('Mark a part seed'),'seed'),new Option(t('Mark exclusion / barrier'),'exclude'),new Option(t('Add allowed source color'),'color'));mode.value='seed'
  const sharedPolicy=Object.assign(el('input'),{type:'checkbox'}),sharedLabel=el('label');sharedLabel.className='toggle';sharedPolicy.setAttribute('aria-label',t('Keep shared colors unassigned'));sharedLabel.append(sharedPolicy,document.createTextNode(t('Keep shared colors unassigned')))
  const sharedHint=el('p','Requires chosen source colors for every part. Any RGB used by multiple parts remains unassigned, and cannot be used as a seed.')
  const disconnectedPolicy=Object.assign(el('input'),{type:'checkbox'}),disconnectedLabel=el('label');disconnectedLabel.className='toggle';disconnectedPolicy.setAttribute('aria-label',t('Review disconnected regions'));disconnectedLabel.append(disconnectedPolicy,document.createTextNode(t('Review disconnected regions')))
  const disconnectedHint=el('p','Choose shared-color safety first. Disconnected regions with matching colors may belong to other objects. Review each one; unchecked regions remain unassigned.')
  const sharedReviewPolicy=Object.assign(el('input'),{type:'checkbox'}),sharedReviewLabel=el('label');sharedReviewLabel.className='toggle';sharedReviewPolicy.setAttribute('aria-label',t('Review shared-color islands'));sharedReviewLabel.append(sharedReviewPolicy,document.createTextNode(t('Review shared-color islands')))
  const sharedReviewHint=el('p','Shared-color islands have no suggested owner. Assign each exact region yourself or leave it unassigned.')
  const candidateBox=el('section'),candidateSummary=el('p'),candidateList=el('div');candidateBox.className='segmentation-candidate-review';candidateBox.hidden=true;candidateBox.setAttribute('aria-label',t('Disconnected region review'));candidateSummary.setAttribute('role','status');candidateList.className='segmentation-candidates';candidateBox.append(el('h3','Disconnected region review'),el('p','Thumbnails show source context within each region’s bounds. Check the highlighted pixel and confirm the exact selection in a new preview before saving.'),candidateSummary,candidateList)
  const candidateFocus=el('div');candidateFocus.className='segmentation-candidate-focus';candidateFocus.hidden=true;candidateFocus.setAttribute('aria-hidden','true');A.native.append(candidateFocus)
  sharedPolicy.onchange=()=>{if(!sharedPolicy.checked){disconnectedPolicy.checked=false;sharedReviewPolicy.checked=false;}invalidate();sync()}
  disconnectedPolicy.onchange=()=>{if(!disconnectedPolicy.checked)sharedReviewPolicy.checked=false;invalidate();sync()}
  sharedReviewPolicy.onchange=()=>{invalidate();sync()}
  const activePart=el('select'),x=Object.assign(el('input'),{type:'number',min:0,max:asset.width-1,value:0,step:1,required:true}),y=Object.assign(el('input'),{type:'number',min:0,max:asset.height-1,value:0,step:1,required:true})
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.onclick=fn;return n}
  let busy=false,ready=false,initialVersion=null,review=null,parts=[{name:t('Part {number}',{number:1}),seeds:[],restrict:false,allowedText:''},{name:t('Part {number}',{number:2}),seeds:[],restrict:false,allowedText:''}],excluded=[],partIndex=0
  let candidateResult=null,selectedIds=new Set(),sharedAssignments=new Map()
  const markerColors=['#f2a34a','#4cb6d4','#be7bed','#74b85c','#ec7195','#e1d05e']
  const same=(a,b)=>a.x===b.x&&a.y===b.y
  const parseColors=p=>p.allowedText.trim().split(/[\s,;]+/).filter(Boolean).map(c=>c.toLowerCase())
  const rgbAt=p=>{const rgba=sample.getContext('2d',{willReadFrequently:true}).getImageData(p.x,p.y,1,1).data;return {rgba,rgb:'#'+Array.from(rgba.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')}}
  const verify=()=>{if(!sameTarget()||initialVersion!==getVersion())throw Error(t('Source changed; reopen marked separation.'))}
  function resize(){for(const item of [A,B,C]){item.native.style.width=asset.width*Number(zoom.value)+'px';item.native.style.height=asset.height*Number(zoom.value)+'px'}}
  zoom.onchange=resize
  function invalidate(keepCandidates=false){review=null;apply.disabled=true;B.figure.hidden=true;C.figure.hidden=true;overlay.removeAttribute('src');metrics.replaceChildren();rows.replaceChildren();candidateFocus.hidden=true
    if(!keepCandidates){candidateResult=null;selectedIds.clear();sharedAssignments.clear();candidateBox.hidden=true;candidateList.replaceChildren();candidateSummary.textContent=''}
  }
  function showCandidateSummary(pending=false){
    if(!candidateResult)return
    const n=selectedIds.size+sharedAssignments.size,pixels=candidateResult.candidates.filter(c=>selectedIds.has(c.id)||sharedAssignments.has(c.id)).reduce((sum,c)=>sum+c.pixels,0)
    candidateSummary.textContent=t('{shown} of {total} candidate regions · {selected} selected ({pixels} pixels)',{shown:candidateResult.candidates.length,total:candidateResult.totalCandidates,selected:n,pixels})+(candidateResult.omittedCandidates?' '+t('Some candidates are not shown; they remain unassigned.'):'')+(pending?' '+t('Selection changed. Preview again before saving.'):'')
  }
  function inspectCandidate(c){
    const {x,y,w,h}=c.bounds;candidateFocus.style.left=x/asset.width*100+'%';candidateFocus.style.top=y/asset.height*100+'%';candidateFocus.style.width=w/asset.width*100+'%';candidateFocus.style.height=h/asset.height*100+'%';candidateFocus.hidden=false
    candidateFocus.scrollIntoView({block:'center',inline:'center',behavior:'instant'})
  }
  function renderCandidates(result){
    candidateResult=result;selectedIds=new Set(result.candidates.filter(c=>c.selected&&!c.shared).map(c=>c.id));sharedAssignments=new Map(result.candidates.filter(c=>c.selected&&c.shared).map(c=>[c.id,c.partIndex]));candidateList.replaceChildren();candidateBox.hidden=false
    if(!result.candidates.length){candidateList.append(el('p','No disconnected candidate regions found.'));showCandidateSummary();return}
    for(const c of result.candidates){
      const card=el('div'),label=el('label'),checkbox=Object.assign(el('input'),{type:'checkbox',checked:selectedIds.has(c.id)}),caption=el('span'),details=el('small'),thumb=el('canvas')
      card.className='segmentation-candidate-card';label.className='segmentation-candidate-label';caption.textContent=c.shared?t('Shared RGB {color}',{color:c.rgb}):t('Assign region to {name}',{name:c.partName});details.textContent=t('{count} pixels · anchor ({x}, {y})',{count:c.pixels,x:c.anchor.x,y:c.anchor.y});checkbox.setAttribute('aria-label',caption.textContent+' · '+details.textContent);checkbox.dataset.candidateId=c.id
      const {x,y,w,h}=c.bounds,dx=Math.max(0,x-2),dy=Math.max(0,y-2),dw=Math.min(asset.width,x+w+2)-dx,dh=Math.min(asset.height,y+h+2)-dy
      thumb.width=dw;thumb.height=dh;const scale=Math.max(.05,Math.min(8,96/Math.max(dw,dh)));thumb.style.width=dw*scale+'px';thumb.style.height=dh*scale+'px';thumb.className='segmentation-candidate-thumb';thumb.setAttribute('aria-hidden','true');const ctx=thumb.getContext('2d');ctx.drawImage(sample,dx,dy,dw,dh,0,0,dw,dh)
      const thumbWrap=el('div'),anchor=el('span');thumbWrap.className='segmentation-candidate-thumb-wrap';anchor.setAttribute('aria-hidden','true');anchor.className='segmentation-candidate-anchor';anchor.style.left=(c.anchor.x-dx+.5)*scale+'px';anchor.style.top=(c.anchor.y-dy+.5)*scale+'px';thumbWrap.append(thumb,anchor)
      checkbox.onchange=()=>{if(checkbox.checked)selectedIds.add(c.id);else selectedIds.delete(c.id);invalidate(true);showCandidateSummary(true);status.textContent=t('Selection changed. Preview again before saving.');sync()}
      if(c.shared){
       label.classList.add('segmentation-shared-candidate-label')
       const select=el('select');select.dataset.sharedCandidateId=c.id;select.setAttribute('aria-label',caption.textContent+' · '+details.textContent)
       select.append(new Option(t('Leave region unassigned'),''))
       for(const i of c.partIndices)select.append(new Option(parts[i].name,String(i)))
       select.value=sharedAssignments.has(c.id)?String(sharedAssignments.get(c.id)):''
       select.onchange=()=>{if(select.value==='')sharedAssignments.delete(c.id);else sharedAssignments.set(c.id,Number(select.value));invalidate(true);showCandidateSummary(true);status.textContent=t('Selection changed. Preview again before saving.');sync()}
       label.append(caption,select)
      }else label.append(checkbox,caption)
      card.append(thumbWrap,label,details,button('Locate region in source',()=>inspectCandidate(c)));candidateList.append(card)
    }
    showCandidateSummary()
  }
  function markState(){
    const frag=document.createDocumentFragment()
    function mark(p,label,color){const n=el('span');n.textContent=label;n.style.setProperty('--mark-color',color);n.style.left=((p.x+.5)/asset.width*100)+'%';n.style.top=((p.y+.5)/asset.height*100)+'%';frag.append(n)}
    parts.forEach((p,i)=>p.seeds.forEach(seed=>mark(seed,String(i+1),markerColors[i])))
    excluded.forEach(p=>mark(p,'×','#fff'))
    marks.replaceChildren(frag);markInfo.textContent=t('{seeds} seed marks · {excluded} excluded pixels',{seeds:parts.reduce((n,p)=>n+p.seeds.length,0),excluded:excluded.length});sync()
  }
  function sync(){
    preview.disabled=busy||!ready||parts.some(p=>!p.name.trim()||!p.seeds.length)||(sharedPolicy.checked&&parts.some(p=>!p.restrict))
    apply.disabled=busy||!review
    disconnectedPolicy.disabled=busy||!sharedPolicy.checked
    sharedReviewPolicy.disabled=busy||!sharedPolicy.checked||!disconnectedPolicy.checked
    add.disabled=busy||parts.length>=6;activePart.disabled=busy||mode.value==='exclude'
    mark.disabled=busy||!ready
    clearExcluded.disabled=busy||!excluded.length
  }
  function swatch(p){
    const span=el('span'),ctx=sample.getContext('2d',{willReadFrequently:true}),c=ctx.getImageData(p.x,p.y,1,1).data
    const rgb='#'+Array.from(c.slice(0,3),v=>v.toString(16).padStart(2,'0')).join('')
    span.className='segmentation-color';span.style.setProperty('--seed-color',rgb);span.textContent=rgb+' · '+p.x+', '+p.y
    return span
  }
  function updateParts(){
    activePart.replaceChildren(...parts.map((p,i)=>new Option(p.name||t('Part {number}',{number:i+1}),String(i))));partIndex=Math.min(partIndex,parts.length-1);activePart.value=String(partIndex)
    partsList.replaceChildren()
    for(const [i,p]of parts.entries()){
      const block=el('section'),heading=el('strong');heading.textContent=t('Part {number}',{number:i+1});heading.style.setProperty('--part-color',markerColors[i]);heading.className='segmentation-part-heading'
      const input=Object.assign(el('input'),{type:'text',maxLength:96,required:true,value:p.name})
      input.oninput=()=>{p.name=input.value;activePart.options[i].textContent=p.name||t('Part {number}',{number:i+1});invalidate();sync()}
      const restrict=Object.assign(el('input'),{type:'checkbox',checked:p.restrict}),restrictLabel=el('label');restrictLabel.className='toggle';restrict.setAttribute('aria-label',t('Restrict part {number} to chosen colors',{number:i+1}));restrictLabel.append(restrict,document.createTextNode(t('Restrict to chosen source colors')))
      const allowed=Object.assign(el('input'),{type:'text',value:p.allowedText,maxLength:400,placeholder:'#RRGGBB, #RRGGBB'}),allowedField=field('Part {number} allowed colors',allowed,{number:i+1});allowedField.hidden=!p.restrict
      restrict.onchange=()=>{p.restrict=restrict.checked;allowedField.hidden=!p.restrict;invalidate();sync()}
      allowed.oninput=()=>{p.allowedText=allowed.value;invalidate();sync()}
      const seedList=el('div');seedList.className='segmentation-seeds'
      for(const [j,seed]of p.seeds.entries()){
        const item=el('div');item.append(swatch(seed),button('Remove seed mark',()=>{p.seeds.splice(j,1);invalidate();updateParts();markState()}));seedList.append(item)
      }
      const select=button('Mark this part',()=>{mode.value='seed';partIndex=i;activePart.value=String(i);sync();status.textContent=t('Click or tap visible pixels belonging to the selected part.')})
      const remove=button('Remove part',()=>{if(parts.length<=2)return;parts.splice(i,1);partIndex=0;invalidate();updateParts();markState()});remove.disabled=parts.length<=2
      block.append(heading,field('Part {number} name',input,{number:i+1}),restrictLabel,allowedField,seedList,select,remove);partsList.append(block)
    }
    sync()
  }
  function coordinate(){if(!x.reportValidity()||!y.reportValidity())return null;return {x:Number(x.value),y:Number(y.value)}}
  function record(p,drag=false){
    if(!p||!ready||busy)return false
    const key=mode.value,{rgba,rgb}=rgbAt(p)
    if(key==='color'){
      if(rgba[3]!==255){status.textContent=t('Choose a fully opaque source color.');return false}
      const part=parts[partIndex],colors=parseColors(part)
      if(!colors.includes(rgb)){if(colors.length>=32){status.textContent=t('Each part can allow up to 32 source colors.');return false}colors.push(rgb)}
      part.restrict=true;part.allowedText=colors.join(', ');invalidate();updateParts();markState();return true
    }else if(key==='seed'){
      if(rgba[3]!==255){status.textContent=t('Choose a fully opaque pixel as a material seed.');return false}
      if(excluded.some(e=>same(e,p))){status.textContent=t('Remove the exclusion mark before using this seed.');return false}
      if(parts.some((part,i)=>i!==partIndex&&part.seeds.some(s=>same(s,p)))){status.textContent=t('That pixel is already marked for another part.');return false}
      const part=parts[partIndex],seeds=part.seeds
      if(part.restrict&&!parseColors(part).includes(rgb)){status.textContent=t('This seed color is not in the allowed source colors. Choose it first.');return false}
      if(seeds.some(s=>same(s,p))){status.textContent=t('This seed is already marked.');return false}
      if(seeds.length>=6){status.textContent=t('Each part can have up to six seeds.');return false}
      seeds.push(p);invalidate();updateParts()
    }else{
      if(parts.some(part=>part.seeds.some(s=>same(s,p)))){status.textContent=t('Remove the seed before excluding this pixel.');return false}
      if(excluded.some(s=>same(s,p))){if(drag)return false;excluded=excluded.filter(s=>!same(s,p))}
      else{if(excluded.length>=256){status.textContent=t('Exclusion marks are limited to 256 pixels.');return false}excluded.push(p)}
      invalidate()
    }
    markState();return true
  }
  const point=e=>{const b=source.getBoundingClientRect(),u=Math.floor((e.clientX-b.left)*asset.width/b.width),v=Math.floor((e.clientY-b.top)*asset.height/b.height);return u>=0&&v>=0&&u<asset.width&&v<asset.height?{x:u,y:v}:null}
  source.onclick=e=>{const p=point(e);if(!p)return;x.value=p.x;y.value=p.y;record(p)}
  activePart.onchange=()=>{partIndex=Number(activePart.value)}
  mode.onchange=sync
  async function run(fn){if(busy)return;busy=true;body.inert=true;modal.setAttribute('aria-busy','true');sync()
    try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}
    finally{busy=false;body.inert=false;modal.removeAttribute('aria-busy');sync()}
  }
  const add=button('Add another marked part',()=>{if(parts.length>=6)return;parts.push({name:t('Part {number}',{number:parts.length+1}),seeds:[],restrict:false,allowedText:''});partIndex=parts.length-1;mode.value='seed';invalidate();updateParts();markState()})
  const mark=button('Mark native coordinate',()=>record(coordinate()))
  const clearExcluded=button('Clear exclusion marks',()=>{excluded=[];invalidate();markState()})
  const preview=button('Preview marked separation',()=>void run(async()=>{
    verify();invalidate(true)
    const names=parts.map(p=>p.name.trim().normalize('NFC').toLowerCase());if(names.some(n=>!n||asset.layers.some(l=>l.name.normalize('NFC').toLowerCase()===n))||new Set(names).size!==names.length)throw Error(t('Part names must be unique and different from existing layer names'))
    for(const p of parts.filter(p=>p.restrict)){const allowed=parseColors(p);if(!allowed.length||allowed.length>32||new Set(allowed).size!==allowed.length||allowed.some(c=>!/^#[a-f0-9]{6}$/.test(c)))throw Error(t('Choose 1–32 unique six-digit source colors per restricted part.'));if(p.seeds.some(s=>!allowed.includes(rgbAt(s).rgb)))throw Error(t('Each seed must belong to its part’s allowed source colors.'))}
    if(sharedPolicy.checked){
      const counts=new Map()
      for(const p of parts)for(const color of parseColors(p))counts.set(color,(counts.get(color)??0)+1)
      if(parts.some(p=>p.seeds.some(s=>(counts.get(rgbAt(s).rgb)??0)>1)))throw Error(t('Seed RGB is shared between declared parts; choose an unambiguous material swatch'))
    }
    const args={assetId:asset.id,layerId:layer.id,...(sharedPolicy.checked?{sharedColorPolicy:'residual'}:{}),...(disconnectedPolicy.checked?{disconnectedReview:{selectedIds:[...selectedIds],...(sharedReviewPolicy.checked?{sharedAssignments:[...sharedAssignments].map(([id,partIndex])=>({id,partIndex}))}:{})}}:{}),parts:parts.map(p=>({name:p.name.trim(),seeds:p.seeds.map(s=>({...s})),...(p.restrict?{allowedColors:parseColors(p)}:{})})),excluded:excluded.map(p=>({...p})),expectedVersion:initialVersion}
    const {result:r,version}=await api('reference_segmentation.preview',args)
    if(!modal.open)return;verify()
    if(version!==initialVersion)throw Error(t('Source changed; reopen marked separation.'))
    overlay.src='data:image/png;base64,'+r.data;B.figure.hidden=false;C.figure.hidden=asset.layers.length===1
    const c=r.counts
    for(const [key,label]of [['sourcePixels','Source pixels'],['assignedPixels','Assigned pixels'],['residualPixels','Remaining source pixels'],['ambiguousPixels','Ambiguous pixels'],['unseededPixels','Unseeded pixels'],['protectedPixels','Protected pixels'],['partialAlphaPixels','Partial alpha pixels'],['overlapPixels','Overlapping pixels'],['nonContributingPixels','Noncontributing pixels'],['excludedPixels','Excluded pixels'],['colorRestrictedPixels','Color-restricted residual pixels']]){
      const line=el('span');line.textContent=t(label)+': '+(c[key]??0);metrics.append(line)
    }
    if(r.sharedColorPolicy==='residual'){
      const line=el('span');line.textContent=t('Shared-color residual pixels')+': '+c.sharedColorPixels;metrics.append(line)
      if(r.sharedColors.length){const swatches=el('span');swatches.textContent=t('Unassigned shared colors')+': '+r.sharedColors.join(', ');metrics.append(swatches)}
    }
    if(r.disconnectedReview)renderCandidates(r.disconnectedReview)
    r.parts.forEach((p,i)=>{const row=el('div'),chip=el('span');chip.className='segmentation-overlay-chip';chip.style.background=r.overlayColors[i];row.append(chip,document.createTextNode(p.name+' · '+t('{count} pixels',{count:p.pixels})));rows.append(row)})
    if(r.status==='ready'&&r.canApply){review={...args,expectedVersion:version,fingerprint:r.fingerprint,approved:true};status.textContent=t('Reviewed parts are ready. Unassigned pixels remain in the copied source layer.')}
    else status.textContent=t('No safe separation proposal. Add different seeds or exclusion marks.')+(r.reason?' '+t(({'insufficient-boundary-evidence':'Insufficient boundary evidence.','insufficient-part-evidence':'One or more parts lack enough evidence beyond their seed pixels.','no-unassigned-remainder':'No source remainder; use manual extraction if all pixels belong to the marked parts.','layer-limit':'The copy would exceed the editable layer limit.'})[r.reason]??r.reason):'')+(r.weakParts?.length?' '+t('Weak parts: {names}',{names:r.weakParts.join(', ')}):'')
  }))
  const apply=button('Save marked parts copy',()=>void run(async()=>{if(!review)return;verify();await change('reference_segmentation.apply',review,true);modal.close()}))
  apply.className='primary'
  const controls=el('div');controls.className='modular-fields';controls.append(field('Mark mode',mode),field('Active marked part',activePart),field('Native X coordinate',x),field('Native Y coordinate',y),mark,clearExcluded,field('Pixel comparison zoom',zoom))
  const actions=el('div');actions.className='modular-part-actions';actions.append(preview,apply)
  candidateBox.append(button('Preview selected regions',()=>{preview.click();pictures.scrollIntoView({block:'nearest'})}))
  const header=el('div');header.className='modular-header';header.append(el('h2','Separate marked material parts'),button('Close',()=>modal.close()))
  body.append(partsList,add,sharedLabel,sharedHint,disconnectedLabel,disconnectedHint,sharedReviewLabel,sharedReviewHint,controls,markInfo,pictures,actions,status,metrics,rows,candidateBox)
  modal.append(header,el('p','Name two to six parts yourself. Mark up to six representative opaque pixels per part, then review competing color and connectivity evidence. Mark other pixels as exclusions or barriers. For exact material boundaries, restrict a part to manually chosen source colors. Uncertain or unapproved colors stay in the original layer of the copy. No automatic material names.'),body)
  modal.addEventListener('close',()=>modal.remove(),{once:true});document.body.append(modal);modal.showModal();resize();updateParts()
  void run(async()=>{if(!sameTarget())return;const v=getVersion(),{result:r,version}=await api('render.preview',{assetId:asset.id,layerId:layer.id,frame:0,expectedVersion:v});if(!modal.open||!sameTarget())return
    if(version!==v||getVersion()!==v)throw Error(t('Source changed; reopen marked separation.'))
    source.src='data:image/png;base64,'+r.data;await source.decode();if(!modal.open||!sameTarget())return
    sample.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,asset.width,asset.height);if(asset.layers.length>1){const original=await api('render.preview',{assetId:asset.id,frame:0,expectedVersion:v});if(original.version!==v||getVersion()!==v)throw Error(t('Source changed; reopen marked separation.'));composite.src='data:image/png;base64,'+original.result.data}
    initialVersion=v;ready=true;markState();status.textContent=t('Click or tap visible pixels belonging to the selected part.')
  })
}
