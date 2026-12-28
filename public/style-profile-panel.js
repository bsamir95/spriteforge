import { errorText,t } from './i18n.js'

const fields={
  name:'Profile name',primary:'Art style',secondary:'Secondary style',renderer:'Default local renderer',
  atmosphere:'Atmosphere',perspective:'Perspective',lighting:'Lighting direction',shadow:'Shadow direction',
  shading:'Shading',palette:'Palette',locked:'Constrain generated colors and brush ink',tileSize:'Tile size',
  pixelScale:'Pixel scale',worldScale:'World scale',outline:'Outline width',outlineColor:'Outline color',materials:'Material ramps',
}
export function openStyleProfile({dialog,api,change,download,sameProject,afterApply}) {
  dialog('Portable style profile','palette','',undefined,undefined,true)
  const root=document.querySelector('dialog form')
  const body=root.querySelector('.content'), err=root.querySelector('#err')
  function el(tag,text){
    const node=document.createElement(tag)
    if(text!==undefined)node.textContent=text
    return node
  }
  const button=(text,fn)=>{
    const node=el('button',t(text))
    node.type='button'
    node.addEventListener('click',fn)
    return node
  }
  const description=el('p',t('Move palette, scale, light, outline and material ramps between projects. Existing art, references and linked styles stay unchanged.'))
  const use=el('p',t('Applying a profile does not repaint existing assets. In Reference Studio, Material finish can use the profile’s top-left or top-right light; it does not change camera angle.'))
  use.className='muted'
  const materialUse=el('p',t('Material tones can use a saved ramp. Pixel effects can use a 1–4 px project contour. Both are opt-in.'))
  materialUse.className='muted'
  const geometryUse=el('p',t('In Generator Lab, Item Kit can use the project’s Front or Three-quarter camera and pixel scale 1 or 2. It does not reproject imported images.'))
  geometryUse.className='muted'
  const fileLabel=el('label',t('Choose style profile JSON'))
  fileLabel.className='control'
  const file=el('input')
  file.type='file'
  file.accept='.json,application/json'
  fileLabel.append(file)
  const preview=el('div')
  const status=el('p')
  status.setAttribute('role','status')
  const actions=el('div')
  actions.className='row'
  let approved=null,busy=false,auditCursor=null,auditVersion=null
  const live=()=>root.isConnected&&sameProject()
  const update=()=>{
    get.disabled=busy
    file.disabled=busy
    apply.disabled=busy||!approved
    auditStart.disabled=busy
    auditNext.disabled=busy||!auditCursor
  }
  const clear=()=>{
    approved=null
    status.textContent=''
    preview.replaceChildren()
    update()
  }
  const run=async(fn)=>{
    if(busy||!live())return
    err.textContent=''
    busy=true
    update()
    try{await fn()}catch(e){if(live()){clear();err.textContent=errorText(e)}}
    finally{busy=false;if(live())update()}
  }
  function visual(value){
    const wrap=el('div')
    if(typeof value==='boolean')wrap.textContent=t(value?'On':'Off')
    else if(Array.isArray(value)){
      const colors=el('div')
      colors.className='colors'
      colors.setAttribute('aria-label',value.join(' '))
      for(const c of value){
        const swatch=el('span')
        swatch.style.cssText='height:14px;width:14px;display:inline-block;border-radius:2px;'
        swatch.style.backgroundColor=c
        swatch.title=c
        colors.append(swatch)
      }
      wrap.append(colors,el('small',t('{count} colors',{count:value.length})))
    }else if(typeof value==='object'){
      for(const [k,ramp] of Object.entries(value))wrap.append(el('p',t(k)+': '+ramp.join(' ')))
      if(!Object.keys(value).length)wrap.textContent=t('Default material ramps')
    }else wrap.textContent=value
    return wrap
  }
  function show(changes){
    const table=el('table'), head=el('thead'), titles=el('tr')
    table.style.cssText='width:100%;overflow-wrap:anywhere;'
    for(const title of ['Field','Current style','Proposed style'])titles.append(el('th',t(title)))
    head.append(titles)
    const rows=el('tbody')
    for(const {field,before,after} of changes){
      const tr=el('tr')
      const key=el('th',t(fields[field]??field)); key.scope='row'
      const from=el('td'),to=el('td')
      from.append(visual(before));to.append(visual(after))
      tr.append(key,from,to);rows.append(tr)
    }
    table.append(head,rows)
    preview.append(table)
  }
  // Review the whole project using bounded native pages; never write or
  // silently remap the palette. A restart explicitly discards old results.
  const audit=el('details'),auditTitle=el('summary',t('Production pack preflight'))
  const auditHelp=el('p',t('Read-only native frame audit. Review color, alpha, scale, anchor and raster metadata. Visual quality and engine exports still need testing.'))
  const auditStatus=el('p'),auditRows=el('div'),auditButtons=el('div')
  auditStatus.setAttribute('role','status');auditButtons.className='row'
  const auditScope={frames:'all',pageFrames:25,includeAssetSummary:true}
  const reviewPage=async(reset)=>{
    if(reset){auditCursor=null;auditVersion=null}
    const pending=auditCursor,version=auditVersion
    auditRows.replaceChildren();auditStatus.textContent=t('Reviewing native frames…')
    try{
      const {result:r}=await api('quality.review_style_pack',{scope:{...auditScope,...(pending?{cursor:pending}:{})},...(version!==null?{expectedVersion:version}:{})})
      if(!live())return
      auditVersion=r.reviewedVersion;auditCursor=r.page.nextCursor
      auditStatus.textContent=t('{assets} assets · frames {from}–{to} of {total} · {mismatch} frame errors on this page',{assets:r.page.assetCount,from:r.page.reviewedFrames?r.page.offset+1:0,to:r.page.offset+r.page.reviewedFrames,total:r.page.totalFrames,mismatch:r.summary.technicalStatus.mismatch})
      const list=el('ul')
      for(const a of r.assetSummary){
        const row=el('li'),title=el('strong',a.name)
        const labels={palette:'Palette',alpha:'Alpha',grid:'Grid',physicalBounds:'Visible bounds',pixelScale:'Pixel scale',tileSize:'Tile size',worldScale:'World scale',perspective:'Perspective',lighting:'Lighting direction',assetContract:'Raster metadata'}
        const problems=Object.entries(a.issues).map(([key,v])=>t(labels[key]??key)+': '+(v.mismatch?v.mismatch+' '+t('Errors'):'')+(v.advisory?' '+v.advisory+' '+t('Advisories'):''))
        if(a.anchor.status!=='match')problems.push(t('Anchor')+': '+t(a.anchor.status==='unknown'?'Unknown':'Invalid'))
        if(a.contractWarningFrames.length)problems.push(a.contractWarningFrames.map(x=>x.reason).join('; '))
        row.append(title,el('div',t('Frames {from}–{to} of {total}',{from:a.firstFrame+1,to:a.lastFrame+1,total:a.frameCount})),el('small',problems.join(' · ')||t('No measured warning; visual review still required.')))
        list.append(row)
      }
      auditRows.append(list)
      auditStatus.scrollIntoView({block:'nearest'})
    }catch(e){
      if(live()){auditCursor=null;auditVersion=null;auditStatus.textContent=t('Review stopped. Restart to check the current project.')}
      throw e
    }
  }
  const auditStart=button('Review pack from start',()=>run(()=>reviewPage(true)))
  const auditNext=button('Next review page',()=>run(()=>reviewPage(false)))
  auditButtons.append(auditStart,auditNext);audit.append(auditTitle,auditHelp,auditButtons,auditStatus,auditRows)
  const get=button('Export style profile',()=>run(async()=>{
    const {result}=await api('style_profile.export')
    if(live())download(result)
  }))
  const apply=button('Apply reviewed profile',()=>run(async()=>{
    if(!approved)return
    const {style}=await change('style_profile.apply',approved)
    if(live()){afterApply(style);root.closest('dialog')?.close()}
  }))
  apply.className='primary'
  file.addEventListener('change',()=>{
    clear()
    const chosen=file.files?.[0]
    if(!chosen)return
    run(async()=>{
      if(chosen.size>65536)throw new Error(t('Choose a valid SpriteForge style profile file.'))
      let input
      try{input=JSON.parse(await chosen.text())}catch{throw new Error(t('Choose a valid SpriteForge style profile file.'))}
      if(!live())return
      const {result}=await api('style_profile.preview',{profile:input})
      if(!live())return
      if(!result.changes.length){
        status.textContent=t('This profile does not change the project style')
        return
      }
      show(result.changes)
      status.textContent=t('Review the changes below. Applying the profile is one undoable action.')
      approved={profile:result.profile,fingerprint:result.fingerprint,expectedVersion:result.reviewedVersion}
    })
  })
  actions.append(get,apply)
  body.insertBefore(description,err)
  body.insertBefore(use,err)
  body.insertBefore(materialUse,err)
  body.insertBefore(geometryUse,err)
  body.insertBefore(fileLabel,err)
  body.insertBefore(actions,err)
  body.insertBefore(status,err)
  body.insertBefore(preview,err)
  body.insertBefore(audit,err)
  update()
}
