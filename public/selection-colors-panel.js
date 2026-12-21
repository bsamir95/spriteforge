import {t as translate} from './i18n.js'

const ink=/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i
export function openSelectionColors({asset,layer,api,change,sameProject,t=translate}){
  const el=(tag,key)=>{
    const node=document.createElement(tag)
    if(key)node.textContent=t(key)
    return node
  }
  const modal=el('dialog'),work=el('div'),grid=el('div'), status=el('p'),picture=el('div'),actions=el('div')
  modal.setAttribute('aria-label',t('Keep selected colors'))
  modal.style.cssText='width:min(580px,92vw);max-height:86vh;overflow:auto;padding:16px;box-sizing:border-box'
  grid.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,112px),1fr));gap:5px;max-height:207px;overflow:auto;padding:2px'
  grid.setAttribute('role','group');grid.setAttribute('aria-label',t('Colors inside the selection'))
  actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin:10px 0'
  status.setAttribute('role','status')
  const args={assetId:asset.id,layerId:layer.id}
  const picked=new Set()
  let busy=false,version,approved
  const makeButton=(key,fn)=>{
    const b=el('button',key);b.type='button';b.style.minHeight='40px';b.addEventListener('click',fn);return b
  }
  function reset(){
    approved=null;picture.replaceChildren();apply.disabled=true
    compare.disabled=!picked.size
    status.textContent=t('{count} colors marked to keep.',{count:picked.size})
  }
  async function run(task){
    if(busy||!modal.open||!sameProject())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await task()}catch(error){if(modal.open)status.textContent=t(error?.message??String(error))}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const compare=makeButton('Preview filtered selection',()=>void run(async()=>{
    reset()
    if(!picked.size)return
    const {result,version:reviewVersion}=await api('selection.keep_colors_preview',{...args,colors:[...picked]})
    if(!modal.open||!sameProject())return
    if(reviewVersion!==version)throw Error('The canvas changed. Reopen this panel to refresh the colors.')
    const mask=el('img')
    mask.alt=t('Filtered selection mask')
    mask.style.cssText='display:block;width:min(100%,176px);image-rendering:pixelated;background:#42484c'
    mask.src='data:image/png;base64,'+result.data
    picture.replaceChildren(mask)
    status.textContent=t('{matched} pixels kept in the selection; {removed} excluded.',result)
    if(!result.matched)return
    approved={...args,colors:[...picked],expectedVersion:reviewVersion};apply.disabled=false
  }))
  const apply=makeButton('Keep colors in selection',()=>void run(async()=>{
    if(!approved)return
    try{await change('selection.keep_colors',approved,false);modal.close()}
    catch(error){reset();throw error}
  }))
  apply.className='primary'
  actions.append(compare,apply,makeButton('Close',()=>modal.close()))
  work.append(grid,actions,status,picture)
  const title=el('h2','Keep selected colors'),hint=el('p','Mark the colors to keep inside the current selection. This only changes the selection, not the sprite. Shared colors stay selected; trim them by hand if needed.')
  modal.append(title,hint,work)
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal();reset()
  void run(async()=>{
    const r=await api('selection.keep_colors_swatches',args)
    if(!modal.open||!sameProject())return
    version=r.version
    for(const row of r.result.swatches){
      if(!ink.test(row.color))continue
      const b=makeButton(null,()=>{
        if(picked.has(row.color))picked.delete(row.color)
        else picked.add(row.color)
        b.setAttribute('aria-pressed',String(picked.has(row.color)))
        b.classList.toggle('active',picked.has(row.color));reset()
      })
      b.setAttribute('aria-label',t('Keep {color} ({count} pixels)',{color:row.color,count:row.pixels}))
      b.setAttribute('aria-pressed','false')
      const chip=el('span');chip.style.cssText='display:inline-block;width:13px;height:13px;border:1px solid #9aa1a5;margin-inline-end:5px;vertical-align:middle'
      chip.style.backgroundColor=row.color;chip.setAttribute('aria-hidden','true')
      b.append(chip,row.color);grid.append(b)
    }
    if(r.result.omittedColors)status.textContent=t('Showing the most frequent colors. Use a smaller selection to see the others.')
    else if(!grid.childElementCount)status.textContent=t('No selectable colors in this area.')
  })
}
