import { t, errorText } from './i18n.js'

const variantLimit=8, frameLimit=24, areaLimit=1_000_000

// Same core recipe in both modes. A queue is optional and its entries are
// deliberate snapshots of the form, not an automatic selection of donors.
export function openVariantOverlay({dialog,esc,api,change,project,s,back}) {
  const label=k=>esc(t(k)), opts=project.assets.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')
  const select=(name,key)=>'<label class="control">'+label(key)+'<select name="'+name+'"><option value="">'+label('Choose asset')+'</option>'+opts+'</select></label>'
  const button=(key,text,disabled=false)=>'<button type="button" style="white-space:normal;flex:1 1 130px" data-variant="'+key+'"'+(disabled?' disabled':'')+'>'+label(text)+'</button>'
  dialog('Layered variant transfer','layers',
    '<p>'+label('Transfer an authored overlay to matching artwork without flattening layers or animation.')+'</p>'+
    select('variantSource','Base asset')+select('variantDonor','Reviewed donor asset')+
    '<div class="row">'+button('own','Use a hidden layer of the base',true)+'</div>'+
    '<label class="control">'+label('Donor overlay layer')+'<select name="variantLayer"></select></label>'+
    '<label class="control">'+label('Variant name')+'<input name="variantName" maxlength="96"></label>'+
    '<label class="control">'+label('Frame mapping (donor frame numbers, zero-based)')+
    '<input name="variantFrames" placeholder="0,1,2"></label>'+
    '<label class="toggle"><input name="variantGrowth" type="checkbox">'+label('Allow one-pixel silhouette growth')+'</label>'+
    '<p class="muted">'+label('Every base frame must match the donor underneath the overlay exactly.')+'</p>'+
    '<div class="row" style="flex-wrap:wrap;gap:6px">'+button('add','Add variant to queue')+'</div>'+
    '<section id="variant-queue-section" hidden><p id="variant-queue-count" role="status"></p>'+
    '<p class="muted">'+label('Preview includes only queued variants. Add the current mapping to include it.')+'</p>'+
    '<ol id="variant-queue" style="padding-inline-start:1.65rem;overflow-wrap:anywhere"></ol></section>'+
    '<div class="row" style="flex-wrap:wrap;gap:6px">'+button('preview','Preview edits')+
    button('apply','Create edited copies (keep sources)',true)+button('back','Kit Edit')+'</div>'+
    '<p id="variant-status" role="status"></p><div class="row"><span>'+label('Before')+' / '+label('After')+'</span><button type="button" data-variant="native">1×</button><button type="button" data-variant="zoom">3×</button></div><div id="variant-review" style="overflow:auto;max-height:50vh;max-width:100%"></div>',
    undefined,undefined,true)
  const form=document.querySelector('#dialog-title').closest('form'),el=form.elements,$=q=>form.querySelector(q)
  const live=()=>form.isConnected&&s.projectId===project.id
  const assets=new Map(project.assets.map(a=>[a.id,a]))
  let busy=false,accepted=null,queue=[],zoom=3
  const status=(key,params)=>{if(form.isConnected)$('#variant-status').textContent=t(key,params)}
  const fresh=()=>accepted&&live()&&accepted.expectedVersion===s.version
  const complete=()=>!!(el.variantSource.value&&el.variantDonor.value&&el.variantLayer.value&&el.variantName.value.trim()&&el.variantFrames.value.trim())
  function draft() {
    if(!complete())throw Error(t('Fill in all variant fields.'))
    const vals=el.variantFrames.value.split(',').map(x=>x.trim())
    if(!vals.every(x=>/^\d+$/.test(x)&&Number(x)<=239))throw Error(t('Enter every donor frame number separated by commas.'))
    const chosen=el.variantLayer.selectedOptions[0]
    return {sourceAssetId:el.variantSource.value,donorAssetId:el.variantDonor.value,donorLayerId:el.variantLayer.value,
      name:el.variantName.value.trim(),layerName:chosen.textContent,frameMap:vals.map(Number),allowOnePixelGrowth:el.variantGrowth.checked}
  }
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
  function duplicate() {
    try { const current=draft();return queue.some(v=>equal(v,current)) } catch { return false }
  }
  function counts(variants) {
    return variants.reduce((acc,v)=>{
      const source=assets.get(v.sourceAssetId)
      acc.frames+=v.frameMap.length
      acc.area+=v.frameMap.length*(source?.width??0)*(source?.height??0)
      return acc
    },{frames:0,area:0})
  }
  function bound(variants) {
    if(variants.length>variantLimit)throw Error(t('Choose at most 8 variants.'))
    const {frames,area}=counts(variants)
    if(frames>frameLimit||area>areaLimit)throw Error(t('Split the variant selection: native review is limited to 24 frames and 1 megapixel'))
  }
  function describe(v) {
    const source=assets.get(v.sourceAssetId)?.name??v.sourceAssetId
    const donor=assets.get(v.donorAssetId)?.name??v.donorAssetId
    return source+' ← '+donor+' · '+v.layerName
  }
  const controls=()=>{
    for(const q of form.querySelectorAll('select,input,[data-variant=back],[data-variant-remove]'))q.disabled=busy
    $('[data-variant=own]').disabled=busy||!el.variantSource.value
    $('[data-variant=add]').disabled=busy||!complete()||queue.length>=variantLimit||duplicate()
    $('[data-variant=preview]').disabled=busy||(!queue.length&&!complete())
    $('[data-variant=preview]').textContent=t(queue.length?'Preview queued variants':'Preview edits')
    $('[data-variant=apply]').disabled=busy||!fresh()
  }
  const invalidate=()=>{accepted=null;$('#variant-review').replaceChildren();$('#err').textContent='';status('');controls()}
  const error=e=>{if(form.isConnected)$('#err').textContent=errorText(e)}
  function renderQueue() {
    $('#variant-queue-section').hidden=!queue.length
    const {frames,area}=counts(queue)
    $('#variant-queue-count').textContent=t('Queued: {count}/8 variants · {frames}/24 frames · {area}/1000000 pixels',{count:queue.length,frames,area})
    $('#variant-queue').innerHTML=queue.map((v,i)=>'<li data-variant-entry="'+i+'" style="margin:8px 0"><strong>'+esc(v.name)+'</strong>'+
      '<div>'+esc(describe(v))+'</div><div class="muted">'+label('Frame mapping')+': '+esc(v.frameMap.join(', '))+
      (v.allowOnePixelGrowth?' · '+label('Allow one-pixel silhouette growth'):'')+'</div>'+
      '<button type="button" style="white-space:normal" aria-label="'+esc(t('Remove variant {number}',{number:i+1}))+'" data-variant-remove="'+i+'">'+label('Remove')+'</button></li>').join('')
    controls()
  }
  function applyZoom() {
    for(const im of form.querySelectorAll('#variant-review img'))im.style.width=(Number(im.dataset.nativeWidth)*zoom)+'px'
  }
  // Split a native contact sheet by its declared layout so every queued
  // mapping has its own label; no resampling or additional core/tool call.
  async function renderReview(result,recipe,expectedVersion) {
    const sheet=new Image()
    sheet.src='data:image/png;base64,'+result.data
    await sheet.decode()
    if(!live()||s.version!==expectedVersion)throw Error(t('Preview again before applying.'))
    const fragment=document.createDocumentFragment()
    let y=0
    for(const [i,item] of result.items.entries()) {
      const v=recipe.variants[i],rowHeight=item.height+result.layout.rowGap
      const canvas=document.createElement('canvas')
      canvas.width=item.width*2;canvas.height=rowHeight*item.frames.length
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false
      for(const [j] of item.frames.entries()) {
        const top=y+j*rowHeight
        ctx.drawImage(sheet,0,top,item.width,item.height,0,j*rowHeight,item.width,item.height)
        ctx.drawImage(sheet,result.layout.columnWidth,top,item.width,item.height,item.width,j*rowHeight,item.width,item.height)
      }
      y+=canvas.height
      const section=document.createElement('article')
      section.dataset.variantReview=String(i)
      section.style.cssText='margin:10px 0;overflow-wrap:anywhere'
      const heading=document.createElement('strong')
      heading.textContent=(i+1)+'. '+item.name
      const mapping=document.createElement('p')
      mapping.className='muted'
      mapping.textContent=describe(v)+' · '+t('Frame mapping')+': '+item.frames.map(f=>f.sourceFrame+'→'+f.donorFrame).join(', ')
      const im=document.createElement('img')
      im.src=canvas.toDataURL('image/png');im.alt=t('Before and after, all mapped frames')
      im.dataset.nativeWidth=String(canvas.width);im.style.cssText='display:block;max-width:none;image-rendering:pixelated'
      section.append(heading,mapping,im)
      fragment.append(section)
    }
    $('#variant-review').replaceChildren(fragment);applyZoom()
  }
  function showDonorLayers(a,own) {
    const layers=own?a.layers.filter(l=>!l.visible):a.layers
    el.variantLayer.innerHTML=layers.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('')
    if(!layers.length&&own)throw Error(t('This base has no hidden authored layers.'))
    if(layers.length)el.variantLayer.value=(own?layers[0]:layers.at(-1)).id
  }
  form.addEventListener('input',()=>invalidate())
  form.addEventListener('change',async ev=>{
    invalidate()
    if(!['variantSource','variantDonor'].includes(ev.target.name)||busy)return
    if(ev.target.name==='variantDonor')el.variantLayer.replaceChildren()
    if(!ev.target.value){controls();return}
    busy=true;controls()
    try{
      const {result}=await api('asset.inspect',{assetId:ev.target.value})
      if(!live())return
      const a=result.asset
      if(ev.target.name==='variantSource'){
        el.variantFrames.value=a.frames.map((_,i)=>i).join(',')
        el.variantName.value=a.name.slice(0,84)+' · variant'
        if(el.variantSource.value===el.variantDonor.value)showDonorLayers(a,true)
      }else showDonorLayers(a,el.variantSource.value===el.variantDonor.value)
    }catch(e){error(e)}finally{busy=false;if(form.isConnected)controls()}
  })
  form.addEventListener('click',async ev=>{
    const target=ev.target.closest('button'),key=target?.dataset.variant
    if((!key&&target?.dataset.variantRemove===undefined)||busy)return
    if(key==='native'||key==='zoom'){zoom=key==='zoom'?3:1;applyZoom();return}
    if(key==='back')return back()
    if(!live())return error(Error(t('Project changed')))
    if(target.dataset.variantRemove!==undefined){
      queue=queue.filter((_,i)=>i!==Number(target.dataset.variantRemove));invalidate();renderQueue();return
    }
    busy=true;controls()
    try{
      if(key==='own'){
        invalidate()
        el.variantDonor.value=el.variantSource.value
        el.variantLayer.replaceChildren()
        const {result}=await api('asset.inspect',{assetId:el.variantSource.value})
        if(!live())return
        showDonorLayers(result.asset,true)
        el.variantFrames.value=result.asset.frames.map((_,i)=>i).join(',')
      }else if(key==='add'){
        const v=draft()
        if(queue.some(q=>equal(q,v)))throw Error(t('This variant is already queued.'))
        bound([...queue,v])
        queue=[...queue,v];invalidate();renderQueue()
      }else if(key==='preview'){
        invalidate();status('Rendering…')
        const variants=queue.length?queue:[draft()]
        bound(variants)
        const recipe={version:1,variants:structuredClone(variants)}
        const expectedVersion=s.version
        const {result,version}=await api('workflow.variant_overlay_preview',{recipe,expectedVersion})
        if(!live())return
        if(version!==expectedVersion||s.version!==expectedVersion)throw Error(t('Preview again before applying.'))
        await renderReview(result,recipe,expectedVersion)
        if(!live())return
        accepted={recipe,expectedVersion,previewToken:result.previewToken}
        status('Preview passed. Apply when ready.')
      }else if(key==='apply'){
        if(!fresh())throw Error(t('Preview again before applying.'))
        const count=accepted.recipe.variants.length
        await change('workflow.variant_overlay_commit',accepted)
        if(!live())return
        accepted=null;queue=[];renderQueue()
        status(count===1?'Variant saved. Original artwork unchanged.':'{count} variants saved. Original artwork unchanged.',{count})
      }
    }catch(e){accepted=null;error(e);status('')}finally{busy=false;if(form.isConnected)controls()}
  })
  renderQueue()
}
