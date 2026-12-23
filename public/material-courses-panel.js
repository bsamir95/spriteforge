import {t as translate} from './i18n.js'

export function supportsMaterialCourses(asset,layer){
  return Boolean(asset&&!asset.approved&&!layer?.locked&&layer?.visible&&layer.opacity===1&&layer.blend==='normal'&&
    !layer.vector&&!layer.hasMask&&!layer.x&&!layer.y&&!layer.attachment&&asset.width<=256&&asset.height<=256&&asset.frames.length===1&&
    !asset.skeleton&&!asset.rigs?.length&&!asset.directionSet&&!asset.styleFamily&&!asset.tileset&&!asset.grid&&!asset.sceneStage&&
    !Object.keys(asset.frames[0].overrides[layer.id]??{}).length)
}
export async function openMaterialCourses(options){return openMaterialBrush({...options,brush:"courses"})}
export async function openMaterialBrush({asset,layer,api,change,palette,t=translate,sameProject=()=>true,brush}){
  const foliage=brush==="foliage",stone=brush==="stone"
  const title=foliage?"Foliage clusters":stone?"Stone facets":"Material courses"
  const applyLabel=foliage?"Apply foliage clusters":stone?"Apply stone facets":"Apply material courses"
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=t(text);return e}
  const dialog=el('dialog');dialog.style.cssText='width:min(520px,92vw);max-height:85vh;overflow:auto'
  dialog.setAttribute('aria-label',t(title))
  const work=el('section'),status=el('p'),pictures=el('div'),base=el('div')
  status.setAttribute('role','status');pictures.style.cssText='display:flex;flex-wrap:wrap;gap:8px'
  const field=(label,node)=>{const f=el('label',label);f.className='control';if(!node.hasAttribute('aria-label'))node.setAttribute('aria-label',t(label));f.append(node);return f}
  const select=(pairs)=>{const v=el('select');for(const [key,text] of pairs)v.append(new Option(t(text),key));return v}
  const axis=select([['horizontal','Horizontal courses'],['vertical','Vertical courses']])
  const colors=palette.map(c=>[c,c]),joint=select(colors),highlight=select([['','No highlight'],...colors])
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const course=num(7,4,32),length=num(14,6,64)
  const lum=c=>0.2126*parseInt(c.slice(1,3),16)+0.7152*parseInt(c.slice(3,5),16)+0.0722*parseInt(c.slice(5,7),16)
  const ordered=[...palette].sort((a,b)=>lum(a)-lum(b))
  const shadow=select(colors),mid=select(colors),bright=select(colors)
  shadow.value=ordered[0];mid.value=ordered[Math.floor((ordered.length-1)/2)];bright.value=ordered.at(-1)
  const size=num(11,5,20),density=num(65,25,100),volume=num(0,0,100),seed=num(0,0,2147483647),scale=num(16,8,40),fractures=num(1,0,2)
  const stoneRamp=Array.from({length:5},(_,i)=>select(i===4?[['','No highlight'],...colors]:colors))
  for(let i=0;i<4;i++)stoneRamp[i].value=ordered[Math.round(i*(ordered.length-1)/3)]
  const light=select([['upper-left','Top left'],['upper-right','Top right']])
  const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b}
  let approved=null,swatches=[]
  const clear=()=>{approved=null;commit.disabled=true;pictures.replaceChildren();status.textContent=''}
  const safe=async fn=>{if(work.inert)return;work.inert=true;try{await fn()}catch(error){status.textContent=t(error.message??String(error))}finally{work.inert=false}}
  const preview=button('Preview effect',()=>safe(async()=>{
    clear(); if(!sameProject())throw Error(t('Project changed'))
    if(!(stone?[scale,seed,fractures]:foliage?[size,density,volume,seed]:[course,length]).every(v=>v.reportValidity()))return
    const baseColors=[...base.querySelectorAll('input:checked')].map(v=>v.value)
    if(!baseColors.length)throw Error(t('Choose one or more exact base colors.'))
    const args={assetId:asset.id,layerId:layer.id,baseColors,joint:joint.value,...(highlight.value?{highlight:highlight.value}:{}),
      axis:axis.value,course:course.valueAsNumber,length:length.valueAsNumber,light:light.value}
    const brushArgs={assetId:asset.id,layerId:layer.id,baseColors,shadow:shadow.value,mid:mid.value,highlight:bright.value,size:size.valueAsNumber,density:density.valueAsNumber,volume:volume.valueAsNumber,seed:seed.valueAsNumber,light:light.value}
    const stoneArgs={assetId:asset.id,layerId:layer.id,baseColors,ramp:stoneRamp.map(v=>v.value).filter(Boolean),scale:scale.valueAsNumber,seed:seed.valueAsNumber,fractures:fractures.valueAsNumber,light:light.value}
    const steps=[{tool:foliage?'draw.foliage_clusters':stone?'draw.stone_facets':'draw.material_courses',args:stone?stoneArgs:foliage?brushArgs:args}]
    const original=await api('render.preview',{assetId:asset.id})
    const {result,version}=await api('workflow.preview',{steps,expectedVersion:original.version})
    if(!dialog.open)return
    for(const [data,label] of [[original.result.data,'Original appearance'],[result.data,'Effect preview']]){
      const f=el('figure');f.style.margin='0';const img=el('img');img.src='data:image/png;base64,'+data
      img.alt=t(label);img.style.cssText='width:clamp(90px,24vw,172px);image-rendering:pixelated;background:#777'
      f.append(img,el('figcaption',label));pictures.append(f)
    }
    if(result.reviewToken){approved={steps,expectedVersion:version,reviewToken:result.reviewToken};commit.disabled=false}
    else status.textContent=t('Workflow QA did not approve this edit.')
  }))
  const commit=button(applyLabel,()=>safe(async()=>{
    if(!approved||!sameProject())return
    const reviewed=approved;clear()
    await change('workflow.batch',reviewed);dialog.close()
  }));commit.className='primary';commit.disabled=true
  work.append(el('p','Choose one or more exact base colors.'),base,...(stone||foliage?[el('p','Choose distinct palette tones from dark to light.')]:[]),...(stone?[...stoneRamp.map((v,i)=>field(['Darkest tone','Shadow tone','Main tone','Light tone','Optional highlight color'][i],v)),field('Facet size (px)',scale),field('Fractures',fractures),field('Seed',seed)]:foliage?[field('Shadow color',shadow),field('Midtone color',mid),field('Highlight color',bright),field('Cluster size (px)',size),field('Density (%)',density),field('Volumetric light and shade (%)',volume),field('Seed',seed)]:[field('Joint color',joint),field('Optional highlight color',highlight),field('Course direction',axis),field('Course spacing (px)',course),field('Joint spacing (px)',length)]),field('Light direction',light),preview,commit,pictures)
  work.addEventListener('input',clear);work.addEventListener('change',clear)
  dialog.append(el('h2',title),el('p',foliage?'Add lit foliage clusters only inside the selected base colors. Review before applying; one Undo.':stone?'Add stone facets only inside the selected base colors. Review before applying; one Undo.':'Add short stone or wood joints only inside the selected base colors. Review before applying; one Undo.'),work,status,button('Close',()=>dialog.close()))
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog);dialog.showModal()
  await safe(async()=>{
    const r=await api('selection.keep_colors_swatches',{assetId:asset.id,layerId:layer.id})
    swatches=r.result.swatches.filter(s=>s.color.length===7)
    for(const {color,pixels} of swatches){
      const input=el('input');input.type='checkbox';input.value=color;input.setAttribute('aria-label',color)
      const row=field(color+' ('+pixels+')',input);row.style.borderLeft='8px solid '+color
      base.append(row)
    }
    if(!swatches.length)status.textContent=t('No opaque selected base colors.')
  })
}
