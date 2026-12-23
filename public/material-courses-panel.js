import {t as translate} from './i18n.js'

export function supportsMaterialCourses(asset,layer){
  return Boolean(asset&&!asset.approved&&!layer?.locked&&layer?.visible&&layer.opacity===1&&layer.blend==='normal'&&
    !layer.vector&&!layer.hasMask&&!layer.x&&!layer.y&&!layer.attachment&&asset.width<=256&&asset.height<=256&&asset.frames.length===1&&
    !asset.skeleton&&!asset.rigs?.length&&!asset.directionSet&&!asset.styleFamily&&!asset.tileset&&!asset.grid&&!asset.sceneStage&&
    !Object.keys(asset.frames[0].overrides[layer.id]??{}).length)
}
export async function openMaterialCourses({asset,layer,api,change,palette,t=translate,sameProject=()=>true}){
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=t(text);return e}
  const dialog=el('dialog');dialog.style.cssText='width:min(520px,92vw);max-height:85vh;overflow:auto'
  dialog.setAttribute('aria-label',t('Material courses'))
  const work=el('section'),status=el('p'),pictures=el('div'),base=el('div')
  status.setAttribute('role','status');pictures.style.cssText='display:flex;flex-wrap:wrap;gap:8px'
  const field=(label,node)=>{const f=el('label',label);f.className='control';if(!node.hasAttribute('aria-label'))node.setAttribute('aria-label',t(label));f.append(node);return f}
  const select=(pairs)=>{const v=el('select');for(const [key,text] of pairs)v.append(new Option(t(text),key));return v}
  const axis=select([['horizontal','Horizontal courses'],['vertical','Vertical courses']])
  const colors=palette.map(c=>[c,c]),joint=select(colors),highlight=select([['','No highlight'],...colors])
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const course=num(7,4,32),length=num(14,6,64)
  const light=select([['upper-left','Top left'],['upper-right','Top right']])
  const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=fn;return b}
  let approved=null,swatches=[]
  const clear=()=>{approved=null;commit.disabled=true;pictures.replaceChildren();status.textContent=''}
  const safe=async fn=>{if(work.inert)return;work.inert=true;try{await fn()}catch(error){status.textContent=t(error.message??String(error))}finally{work.inert=false}}
  const preview=button('Preview effect',()=>safe(async()=>{
    clear(); if(!sameProject())throw Error(t('Project changed'))
    if(!course.reportValidity()||!length.reportValidity())return
    const baseColors=[...base.querySelectorAll('input:checked')].map(v=>v.value)
    if(!baseColors.length)throw Error(t('Choose one or more exact base colors.'))
    const args={assetId:asset.id,layerId:layer.id,baseColors,joint:joint.value,...(highlight.value?{highlight:highlight.value}:{}),
      axis:axis.value,course:course.valueAsNumber,length:length.valueAsNumber,light:light.value}
    const steps=[{tool:'draw.material_courses',args}]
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
  const commit=button('Apply material courses',()=>safe(async()=>{
    if(!approved||!sameProject())return
    const reviewed=approved;clear()
    await change('workflow.batch',reviewed);dialog.close()
  }));commit.className='primary';commit.disabled=true
  work.append(el('p','Choose one or more exact base colors.'),base,field('Joint color',joint),field('Optional highlight color',highlight),
    field('Course direction',axis),field('Course spacing (px)',course),field('Joint spacing (px)',length),field('Light direction',light),preview,commit,pictures)
  work.addEventListener('input',clear);work.addEventListener('change',clear)
  dialog.append(el('h2','Material courses'),el('p','Add short stone or wood joints only inside the selected base colors. Review before applying; one Undo.'),work,status,button('Close',()=>dialog.close()))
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
