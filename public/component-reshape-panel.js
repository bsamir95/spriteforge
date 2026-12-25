import { t as translate } from './i18n.js'
import { supportsDetailContrast } from './detail-contrast-panel.js'

export const supportsComponentReshape=(asset,layer)=>supportsDetailContrast(asset,layer)&&!asset.approved
const url=data=>'data:image/png;base64,'+data
async function image(data) {
  const img=new Image()
  img.src=url(data)
  await img.decode()
  return img
}

const mapColors={added:[124,231,253,255],removed:[255,104,158,255],modified:[255,197,99,255]}
export function reshapeDifference(before,after){
  if(before.length!==after.length||before.length%4)throw Error('Invalid RGBA comparison')
  const data=new Uint8ClampedArray(after.length)
  const counts={added:0,removed:0,modified:0}
  for(let i=0;i<after.length;i+=4){
    const oldAlpha=before[i+3],alpha=after[i+3]
    if(!oldAlpha&&!alpha)continue
    const type=!oldAlpha?'added':!alpha?'removed':
      oldAlpha!==alpha||before[i]!==after[i]||before[i+1]!==after[i+1]||before[i+2]!==after[i+2]?'modified':null
    if(type){
      counts[type]++
      data.set(mapColors[type],i)
    }else{
      data[i]=after[i]*.42
      data[i+1]=after[i+1]*.42
      data[i+2]=after[i+2]*.42
      data[i+3]=alpha
    }
  }
  return {data,counts}
}

export function openComponentReshape({asset,layer,api,change,sameProject,separate=false,refine,t=translate}) {
  const el=(tag,key)=>{
    const element=document.createElement(tag)
    if(key!==undefined)element.textContent=t(key)
    return element
  }
  const label=(text,input)=>{
    const row=el('label',text)
    row.className='control'
    input.setAttribute('aria-label',t(text))
    row.append(input)
    return row
  }
  const modal=el('dialog'), work=el('section'), fields=el('div'), actions=el('div'), previews=el('div')
  const status=el('p'), marker=el('span'), guide=el('div'), reviewArea=el('div')
  const title=separate?'Separate and reshape':'Reshape component'
  modal.setAttribute('aria-label',t(title))
  modal.style.cssText='width:min(620px,94vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
  fields.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,132px),1fr));gap:8px'
  if(separate)fields.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,180px),1fr))'
  actions.className='row'
  actions.style.cssText='gap:8px;flex-wrap:wrap;margin:10px 0'
  previews.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,218px),1fr));gap:12px'
  status.setAttribute('role','status')
  const axis=el('select')
  axis.append(new Option(t('Width · add columns'),'x'),new Option(t('Height · add rows'),'y'))
  const anchor=el('select')
  anchor.append(new Option(t('Keep the leading edge fixed'),'start'),new Option(t('Keep the center fixed'),'center'))
  if(separate)anchor.value='center'
  const name=el('input')
  Object.assign(name,{type:'text',required:true,maxLength:96,value:t('Separated part')})
  name.style.minWidth='0'
  const number=(value,min,max)=>{
    const n=el('input')
    Object.assign(n,{type:'number',value,min,max,step:1,required:true})
    n.style.minWidth='0'
    return n
  }
  const seam=number('',0,asset.width-1),amount=number(2,1,8)
  const axisNote=el('p')
  const picker=el('canvas')
  picker.width=asset.width;picker.height=asset.height
  picker.style.cssText='width:100%;height:auto;display:block;image-rendering:pixelated;cursor:crosshair;background:repeating-conic-gradient(#414846 0% 25%,#343a38 0% 50%) 0 0 / 12px 12px'
  picker.setAttribute('aria-label',t('Source image with the current selection and seam'))
  guide.style.cssText='position:relative;width:min(100%,300px);margin:6px 0'
  if(separate)guide.style.width='min(100%,232px)'
  guide.hidden=true
  marker.setAttribute('aria-hidden','true')
  marker.style.cssText='position:absolute;pointer-events:none;background:#ffd174;box-shadow:0 0 0 1px #253038'
  const oppositeMarker=marker.cloneNode()
  oppositeMarker.style.background='#a48fff'
  oppositeMarker.hidden=true
  guide.append(picker,marker,oppositeMarker)
  let approved,busy=false,box
  const button=(key,run)=>{
    const b=el('button',key);b.type='button';b.style.minHeight='40px';b.addEventListener('click',run);return b
  }
  const dimensions=()=>axis.value==='x'?asset.width:asset.height
  const axisBounds=()=> axis.value==='x'?[box?.x,box?.w]:[box?.y,box?.h]
  const centered=()=>anchor.value==='center'
  const mirror=coordinate=>{
    const [start,size]=axisBounds()
    return Number.isInteger(start)&&(size>1||centered()&&size===1) ? 2*start+size-1-coordinate : null
  }
  const positionMarker=(line,coordinate)=>{
    const percent=((coordinate+.5)/dimensions()*100)+'%'
    Object.assign(line.style,axis.value==='x'
      ? {left:percent,top:'0',width:'1px',height:'100%'}
      : {left:'0',top:percent,width:'100%',height:'1px'})
  }
  const updateMarker=()=>{
    marker.hidden=!seam.validity.valid
    if(!marker.hidden)positionMarker(marker,seam.valueAsNumber)
    const other=mirror(seam.valueAsNumber)
    oppositeMarker.hidden=!centered()||marker.hidden||other===null||other<=seam.valueAsNumber
    if(!oppositeMarker.hidden)positionMarker(oppositeMarker,other)
  }
  const amountLabel=label('Pixels to insert',amount)
  const configureAxis=()=>{
    const [start,size]=axisBounds()
    const singleCenter=centered()&&size===1&&Number.isInteger(start)
    seam.min=size>1||singleCenter?start:0
    seam.max=singleCenter?start:size>1?start+(centered()?Math.floor((size-2)/2):size-2):dimensions()-1
    if(singleCenter)seam.value=start
    else if(size>1)seam.value=start+Math.floor((size-2)/(centered()?4:2))
    else if(!seam.validity.valid)seam.value=''
    const amountKey=centered()?'Pixels to insert per side':'Pixels to insert'
    amountLabel.firstChild.textContent=t(amountKey)
    amount.setAttribute('aria-label',t(amountKey))
    axisNote.textContent=t(singleCenter
      ? 'The single center seam stays fixed; repeat it on both sides.'
      : separate
      ? 'Click the selected part to place the seam, or enter its coordinate. The other seam mirrors it.'
      : centered()
      ? 'The middle stays fixed. Choose the first seam; the other seam mirrors it. The amount applies to each side.'
      : axis.value==='x'
      ? 'The left side is fixed. Pixels to the right move out.'
      : 'The top side is fixed. Pixels below move down.')
    updateMarker()
  }
  const clear=()=>{
    approved=null
    apply.disabled=true
    previews.replaceChildren()
    reviewArea.replaceChildren()
    status.textContent=''
  }
  const run=async fn=>{
    if(busy||!modal.open||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}
    catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const preview=button('Preview reshape',()=>run(async()=>{
    clear()
    if(![seam,amount,...(separate?[name]:[])].every(x=>x.reportValidity())||(separate&&!name.value.trim()))return
    const args={assetId:asset.id,layerId:layer.id,axis:axis.value,anchor:anchor.value,seam:seam.valueAsNumber,amount:amount.valueAsNumber}
    if(separate){delete args.anchor;args.name=name.value.trim()}
    const {result,version}=await api(separate?'reference_component.reshape_preview':'component_reshape.preview',args)
    if(!modal.open||!sameProject())return
    if(centered()&&Array.isArray(result.metrics.seams)){
      const [first,second]=result.metrics.seams
      if(!guide.hidden){
        positionMarker(marker,first);marker.hidden=false
        positionMarker(oppositeMarker,second);oppositeMarker.hidden=first===second
      }
    }
    for(const [data,key] of [[result.before,'Before reshape'],[result.after,'After reshape']]){
      const figure=el('figure'), native=el('img'), enlarged=el('img'), zoom=el('div')
      figure.style.cssText='margin:0;min-width:0'
      zoom.style.cssText='overflow:auto;max-height:230px;margin-top:8px'
      native.src=enlarged.src=url(data)
      native.alt=t(key)+' · 1×';enlarged.alt=t(key)+' · '+t('Enlarged view')
      native.width=asset.width;native.height=asset.height
      native.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#454b49'
      enlarged.width=asset.width*3;enlarged.height=asset.height*3
      enlarged.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#454b49'
      const actual=el('div');actual.style.overflow='auto';actual.append(native)
      zoom.append(enlarged)
      figure.append(el('figcaption',key),actual,zoom);previews.append(figure)
    }
    if(separate){
      const figure=el('figure'),part=el('img')
      figure.style.cssText='margin:0;min-width:0;overflow:auto'
      part.src=url(result.component);part.alt=t('Selected part before reshape');part.width=asset.width;part.height=asset.height
      part.style.cssText='display:block;image-rendering:pixelated;background:#454b49'
      figure.append(el('figcaption','Selected part before reshape'),part);previews.append(figure)
    }
    const {beforeBounds:before,afterBounds:after,addedPixels:added,movedPixels:moved,seams}=result.metrics
    status.textContent=t('Component: {w1}×{h1} → {w2}×{h2} px. Added: {added}; moved: {moved}.',{
      w1:before.w,h1:before.h,w2:after.w,h2:after.h,added,moved,
    })
    if(seams)status.append(' '+t(seams[0]===seams[1]?'Single center seam: {first}.':'Mirrored seams: {first} and {second}.',{first:seams[0],second:seams[1]}))
    if(separate&&result.metrics.protectedPixels)status.append(' '+t('{protected} protected pixels remain unchanged.',{protected:result.metrics.protectedPixels}))
    showDifference(result)
    approved={...args,fingerprint:result.fingerprint,expectedVersion:version}
    apply.disabled=false
  }))
  const showDifference=result=>{
    const details=el('details'), summary=el('summary','Show changed pixels'), body=el('div')
    details.style.cssText='margin:10px 0'
    summary.style.cssText='cursor:pointer;min-height:36px;padding:7px 0;font-weight:600'
    const message=el('p','Loading change map…')
    message.setAttribute('role','status')
    body.append(message);details.append(summary,body);reviewArea.append(details)
    let drawn=false
    details.addEventListener('toggle',async()=>{
      if(!details.open||drawn)return
      drawn=true
      try {
        const [before,after]=await Promise.all([image(result.before),image(result.after)])
        if(!modal.open||!details.isConnected||!sameProject())return
        const canvas=el('canvas')
        const {width:w,height:h}=asset
        canvas.width=w;canvas.height=h
        const ctx=canvas.getContext('2d',{willReadFrequently:true})
        if([before,after].some(img=>img.naturalWidth!==w||img.naturalHeight!==h))throw Error('Invalid RGBA comparison')
        ctx.drawImage(before,0,0)
        const old=ctx.getImageData(0,0,w,h).data
        ctx.clearRect(0,0,w,h);ctx.drawImage(after,0,0)
        const {data,counts}=reshapeDifference(old,ctx.getImageData(0,0,w,h).data)
        ctx.putImageData(new ImageData(data,w,h),0,0)
        const description=t('{added} added, {removed} removed, {modified} changed',{
          added:counts.added,removed:counts.removed,modified:counts.modified,
        })
        canvas.setAttribute('role','img')
        canvas.setAttribute('aria-label',t('Pixel change map: {counts}',{counts:description}))
        const factor=Math.max(1,Math.min(4,Math.floor(240/w)))
        canvas.style.cssText='width:'+w*factor+'px;display:block;image-rendering:pixelated;background:repeating-conic-gradient(#414846 0% 25%,#343a38 0% 50%) 0 0 / 12px 12px'
        const scroll=el('div'), legend=el('ul')
        scroll.style.cssText='overflow:auto;max-height:240px'
        scroll.append(canvas)
        legend.style.cssText='list-style:none;display:flex;flex-wrap:wrap;gap:8px 14px;padding:0;margin:8px 0'
        for(const [key,label] of [['added','Added'],['removed','Removed'],['modified','Changed']]){
          const row=el('li'), swatch=el('span')
          const [r,g,b]=mapColors[key]
          swatch.style.cssText='display:inline-block;width:10px;height:10px;margin-inline-end:5px;background:rgb('+[r,g,b].join(',')+')'
          swatch.setAttribute('aria-hidden','true')
          row.append(swatch,t(label)+': '+counts[key])
          legend.append(row)
        }
        body.replaceChildren(scroll,legend)
      }catch{
        if(details.isConnected)message.textContent=t('The change map is unavailable. Use the before and after previews.')
      }
    })
  }
  const apply=button('Save as editable copy',()=>run(async()=>{
    if(!approved)return
    try{
      await change(separate?'reference_component.reshape_apply':'component_reshape.apply',approved,true)
      modal.close()
    }catch(error){clear();throw error}
  }))
  apply.className='primary';apply.disabled=true
  const setupGuide=async()=>{
    const assetId=asset.id
    try{
      let data
      if(separate){
        const {result}=await api('reference_component.preview',{assetId,layerId:layer.id,name:'Component'})
        data=[result.before,result.component]
      }else{
        const [source,selection]=await Promise.all([
          api('render.preview',{assetId}),api('render.preview',{assetId,selection:true}),
        ])
        data=[source.result.data,selection.result.data]
      }
      const [base,mask]=await Promise.all(data.map(image))
      if(!modal.open||!sameProject())return
      const ctx=picker.getContext('2d',{willReadFrequently:true})
      ctx.drawImage(base,0,0)
      const art=ctx.getImageData(0,0,asset.width,asset.height)
      ctx.clearRect(0,0,asset.width,asset.height);ctx.drawImage(mask,0,0)
      const selected=ctx.getImageData(0,0,asset.width,asset.height).data
      let minX=asset.width,minY=asset.height,maxX=-1,maxY=-1
      for(let y=0;y<asset.height;y++)for(let x=0;x<asset.width;x++){
        const at=(y*asset.width+x)*4
        if(selected[at+3]<(separate?1:128)||!art.data[at+3])continue
        minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY)
        for(const [k,c] of [64,219,179].entries())art.data[at+k]=.66*art.data[at+k]+.34*c
      }
      if(maxX>=0)box={x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}
      ctx.putImageData(art,0,0);guide.hidden=false
      configureAxis()
    }catch{if(modal.open)status.textContent=t('The seam guide is unavailable. You can enter the coordinate manually.')}
  }
  axis.addEventListener('change',()=>{configureAxis();clear()})
  anchor.addEventListener('change',()=>{configureAxis();clear()})
  seam.addEventListener('input',()=>{updateMarker();clear()})
  amount.addEventListener('input',clear)
  name.addEventListener('input',clear)
  picker.addEventListener('click',event=>{
    const bounds=picker.getBoundingClientRect()
    const ratio=axis.value==='x'?(event.clientX-bounds.x)/bounds.width:(event.clientY-bounds.y)/bounds.height
    let coordinate=Math.floor(ratio*dimensions())
    const other=mirror(coordinate)
    if(centered()&&other!==null)coordinate=Math.min(coordinate,other)
    seam.value=Math.max(+seam.min,Math.min(+seam.max,coordinate))
    updateMarker();clear()
  })
  fields.append(label('Reshape axis',axis),separate?label('New layer name',name):label('Expansion anchor',anchor),label('Seam coordinate',seam),amountLabel)
  actions.append(preview,apply)
  if(separate&&refine)actions.append(button('Trim selection on canvas',()=>{modal.close();refine()}))
  actions.append(button('Close',()=>modal.close()))
  work.append(fields,axisNote,guide,actions,status,reviewArea,previews)
  modal.append(el('h2',title),
    ...(separate
      ? [el('p','Expand the selection equally on both sides. Saving puts the edited part on a new layer in a copy; the original stays unchanged.')]
      : [el('p','Choose where to repeat a row or column inside the selected component. Coordinates start at 0. Click the image or enter a coordinate.'),
         el('p','The preview blocks collisions and protected areas. Saving creates a copy; the source remains unchanged.')]),
    work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal()
  configureAxis();void run(setupGuide)
}
