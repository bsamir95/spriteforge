import {t as translate} from './i18n.js'
import {supportsDetailContrast} from './detail-contrast-panel.js'

export function openReferenceStyle({asset,style,api,change,sameTarget,openRamps,t=translate}){
 const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
 const modal=el('dialog'),work=el('section'),list=el('div'),status=el('p'),images=el('div'),metrics=el('ul')
 modal.setAttribute('aria-label',t('Match several parts to project style'))
 modal.style.cssText='width:min(720px,94vw);max-height:86vh;overflow:auto;padding:14px;box-sizing:border-box'
 images.style.cssText='display:flex;flex-wrap:wrap;gap:12px'
 status.setAttribute('role','status')
 const eligible=(asset.layers??[]).filter(l=>supportsDetailContrast(asset,l)&&l.visible!==false)
 const allowed=new Set((style.palette??[]).map(c=>String(c).toLowerCase()))
 const ramps=Object.entries(style.materials??{}).filter(([,v])=>Array.isArray(v)&&v.length===4&&v.every((c,i)=>/^#[a-f0-9]{6}$/i.test(c)&&(!style.locked||allowed.has(c.toLowerCase()))&&(i===0||luma(c)>luma(v[i-1]))))
 let parts=[],review,busy=false
 const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.addEventListener('click',fn);return n}
 const run=async fn=>{
  if(busy||!modal.open||!sameTarget())return
  busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
  try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=t(e?.message??String(e))}}
  finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
 }
 function invalidate(){review=null;save.disabled=true;images.replaceChildren();metrics.replaceChildren();status.textContent=''}
 function newPart(){return {layerId:'',projectMaterial:'',sourceColors:['','',''],swatches:[]}}
 const labelSelect=(name,options,value,onChange)=>{
  const label=el('label',name),s=el('select');label.className='control';s.style.cssText='min-width:0;width:100%;max-width:100%;min-height:40px'
  s.setAttribute('aria-label',t(name))
  for(const [value,title] of options)s.append(new Option(title,value))
  s.value=value;s.addEventListener('change',()=>onChange(s.value));label.append(s)
  return label
 }
 const draw=()=>{
  list.replaceChildren()
  parts.forEach((part,index)=>{
   const row=el('section');row.style.cssText='border:1px solid #57525f;padding:8px;margin:8px 0;border-radius:6px'
   const title=el('strong','Part {number}');title.textContent=t('Part {number}',{number:index+1})
   row.append(title,labelSelect('Layer',[['',t('Choose a layer')],...eligible.map(l=>[l.id,l.name])],part.layerId,id=>{
    invalidate();part.layerId=id;part.swatches=[];part.sourceColors=['','',''];draw()
    if(id)run(async()=>{const {result}=await api('reference_style.swatches',{assetId:asset.id,layerId:id})
     if(!modal.open||!sameTarget()||part.layerId!==id)return
     part.swatches=result.swatches.filter(r=>/^#[a-f0-9]{6}$/i.test(r.color)).sort((a,b)=>luma(a.color)-luma(b.color))
     draw()
    })
   }),labelSelect('Profile material',[['',t('Choose a project material')],...ramps.map(([k,v])=>[k,t(k[0].toUpperCase()+k.slice(1))+' · '+v.join(' ')])],part.projectMaterial,v=>{part.projectMaterial=v;invalidate();draw()}))
   const length=labelSelect('Source tone count',[['3','3'],['4','4']],String(part.sourceColors.length),v=>{part.sourceColors=Array(Number(v)).fill('');invalidate();draw()})
   row.append(length)
   const fields=el('div');fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px'
   const titles=part.sourceColors.length===4?['Shadow','Low midtone','Midtone','Highlight']:['Shadow','Midtone','Highlight']
   part.sourceColors.forEach((value,i)=>{
    fields.append(labelSelect(titles[i],[['',t('Choose a color')],...part.swatches.map(s=>[s.color,s.color+' · '+s.pixels+' px'])],value,v=>{
     part.sourceColors[i]=v;invalidate()
    }))
   })
   row.append(fields)
   if(part.projectMaterial){
    const sw=el('div');sw.style.cssText='display:flex;gap:4px;flex-wrap:wrap;margin:8px 0'
    for(const c of ramps.find(([k])=>k===part.projectMaterial)?.[1]??[]){const chip=el('span');chip.textContent=c;chip.style.cssText='background:'+c+';padding:4px;color:white;text-shadow:0 1px 2px black';sw.append(chip)}
    row.append(sw)
   }
   const remove=button('Remove part',()=>{parts.splice(index,1);invalidate();draw()});remove.disabled=parts.length<=2;row.append(remove);list.append(row)
  })
  add.disabled=parts.length>=6||parts.length>=eligible.length
  compare.disabled=eligible.length<2||!ramps.length
 }
 function luma(c){const n=parseInt(c.slice(1),16);return .2126*(n>>16)+.7152*((n>>8)&255)+.0722*(n&255)}
 const add=button('Add another part',()=>{parts.push(newPart());invalidate();draw()})
 const compare=button('Preview project style on parts',()=>run(async()=>{
  invalidate()
  if(parts.some(p=>!p.layerId||!p.projectMaterial||p.sourceColors.some(c=>!c)))throw Error(t('Choose a layer, project material and ordered source colors for every part.'))
  if(new Set(parts.map(p=>p.layerId)).size!==parts.length)throw Error(t('Choose each layer only once.'))
  if(parts.some(p=>p.sourceColors.some((c,i)=>i>0&&luma(c)<=luma(p.sourceColors[i-1]))))throw Error(t('Source colors must be ordered darkest to lightest'))
  const {version:expectedVersion}=await api('asset.inspect',{assetId:asset.id})
  const args={assetId:asset.id,expectedVersion,parts:parts.map(({layerId,projectMaterial,sourceColors})=>({layerId,projectMaterial,sourceColors}))}
  const {result,version}=await api('reference_style.preview',args)
  if(!modal.open||!sameTarget())return
  for(const [key,label] of [['before','Material before'],['after','Material after']]){
   const figure=el('figure'),im=el('img');figure.style.cssText='margin:0;max-width:100%'
   im.src='data:image/png;base64,'+result[key];im.alt=t(label);im.style.cssText='display:block;max-width:100%;image-rendering:pixelated;background:#455047'
   im.width=Math.max(asset.width,Math.min(asset.width*2,256));figure.append(el('figcaption',label),im);images.append(figure)
  }
  const rows=result.parts??result.metrics?.parts??[]
  for(const row of rows){const li=el('li'),label=eligible.find(l=>l.id===row.layerId)?.name??row.layerId
   li.textContent=label+' · '+t('{count} pixels',{count:row.changedPixels??row.metrics?.changedPixels??0});
   if(row.metrics)li.append(' · '+t('Unmapped: {count}',{count:row.metrics.unchangedUnmapped??0})+' · '+t('Protected skipped: {count}',{count:row.metrics.protectedMatchingRaw??row.metrics.protectedPixels??0}));metrics.append(li)}
  const merged=result.mergedEdges?.count??result.metrics?.mergedEdges?.count??0
  status.textContent=merged?t('{count} neighboring pixel edges become the same color. Review the before and after images before saving.',{count:merged}):t('Review the complete preview. Source artwork is unchanged.')
  review={...args,fingerprint:result.fingerprint,expectedVersion:version};save.disabled=false
 }))
 const save=button('Save style-matched editable copy',()=>run(async()=>{if(!review)return;await change('reference_style.apply',review,true);modal.close()}));save.className='primary';save.disabled=true
 const actions=el('div');actions.className='row';actions.style.flexWrap='wrap';actions.append(add,compare,save)
 parts=[newPart(),newPart()]
 work.append(list,actions,status,images,metrics)
 modal.append(el('h2','Match several parts to project style'),el('p','Choose existing isolated layers and explicitly map three or four visible colors from darkest to lightest. This adapts material tones, not camera angle, geometry or pixel density.'))
 if(!ramps.length){modal.append(el('p','No valid project ramps for this palette. Open Project material ramps to review them.'),button('Project material ramps',()=>{modal.close();openRamps()}))}
 else if(eligible.length<2)modal.append(el('p','First separate at least two editable parts.'))
 else modal.append(work)
 modal.append(button('Close',()=>modal.close()))
 modal.addEventListener('close',()=>modal.remove(),{once:true})
 document.body.append(modal);modal.showModal();draw()
}
