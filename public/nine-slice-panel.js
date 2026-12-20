import { t as translate, errorText } from './i18n.js'

const sides = ['left','top','right','bottom']
const marginsOf = value => Array.isArray(value) ? Object.fromEntries(sides.map((side,i)=>[side,value[i]])) : value

export function supportsNineSlice(asset) {
  return Boolean(asset?.frames.length===1 && asset.width>=3 && asset.height>=3 && !asset.atlasId &&
    !asset.tileset && !asset.grid && !asset.sceneStage && !asset.skeleton && !asset.rigs?.length)
}

export function openNineSlice({ asset, api, change, dialog, t = translate, download, getVersion }) {
  if (!asset?.id) return
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
  const label = key => escape(t(key))
  let saved = marginsOf(asset.nineSlice)
  const initial = saved ?? {left:Math.max(1,Math.floor(asset.width/4)),right:Math.max(1,Math.floor(asset.width/4)),
    top:Math.max(1,Math.floor(asset.height/4)),bottom:Math.max(1,Math.floor(asset.height/4))}
  const number = (name, title, value, min, max) =>
    '<label class="control">' + label(title) + '<input type="number" name="' + name +
    '" value="' + escape(value) + '" min="' + min + '" max="' + max + '" step="1" required></label>'
  const button = (id,key) => '<button type="button" data-nine="' + id + '">' + label(key) + '</button>'
  dialog('9-Slice', 'scan',
    '<p>' + label('Set the fixed edges. The center stretches while the corners keep their size.') + '</p>' +
    '<fieldset><legend>' + label('Fixed edges (px)') + '</legend><div class="nine-inputs">' +
    sides.map((side,i)=>number(side,['Left','Top','Right','Bottom'][i],initial[side],1,Math.max(1,(i%2?asset.height:asset.width)-1))).join('') +
    '</div></fieldset><fieldset><legend>' + label('Preview size (px)') + '</legend><div class="nine-inputs">' +
    number('width','Target width',Math.min(2048,asset.width*2),1,2048) +
    number('height','Target height',Math.min(2048,asset.height*2),1,2048) +
    '</div></fieldset><div class="nine-compare">' +
    '<figure><figcaption>' + label('Original and guides') + ' · ' + asset.width + ' × ' + asset.height + '</figcaption><div class="nine-guide-source">' +
    '<img id="nine-source" alt="' + label('Original') + '">' + sides.map(side=>'<span class="nine-guide nine-guide-'+side+'" aria-hidden="true"></span>').join('') +
    '</div></figure><figure><figcaption>' + label('Resized preview') + ' <span data-nine-size></span></figcaption><img id="nine-result" alt="' + label('Resized preview') + '"></figure></div>' +
    '<p id="nine-status" role="status"></p><div class="row nine-actions">' +
    (asset.approved ? '<p class="muted">' + label('This asset is approved. Duplicate it to change its margins.') + '</p>' : '') +
    button('save','Save margins') + '<label class="control">' + label('Export target') +
    '<select name="target" aria-label="' + label('Export target') + '"><option value="godot">Godot</option><option value="phaser">Phaser</option><option value="css">CSS</option></select></label>' +
    button('export','Download 9-Slice ZIP') + '</div>', undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = q=>form.querySelector(q)
  const live = () => form.isConnected
  $('.nine-guide-source').style.setProperty('--nine-source-ratio', asset.width / asset.height)
  const inputs = form.elements
  let version=getVersion(), current, timer, generation=0, busy=false
  let shown
  function sizeCanvases() {
    if (!shown || !live()) return
    const [source,target] = $('.nine-compare').children
    const fit = (w,h,box) => Math.min(8, box.clientWidth / w, 260 / h)
    const srcFit = fit(asset.width,asset.height,source), dstFit = fit(shown.width,shown.height,target)
    let scale = Math.min(srcFit,dstFit)
    if (scale>=1) scale=Math.floor(scale)
    const separate = Math.min(asset.width,asset.height,shown.width,shown.height)*scale<18
    $('.nine-guide-source').style.width = asset.width*(separate?srcFit:scale)+'px'
    $('#nine-result').style.width = shown.width*(separate?dstFit:scale)+'px'
    $('[data-nine-size]').textContent = '· '+shown.width+' × '+shown.height+
      (separate ? ' · '+t('Fits separately') : '')
  }
  const observer = new ResizeObserver(sizeCanvases)
  observer.observe($('.nine-compare'))
  form.closest('dialog').addEventListener('close',()=>observer.disconnect(),{once:true})
  const equal = (a,b) => !!a && !!b && sides.every(side=>a[side]===b[side])
  const draft = () => ({
    margins:Object.fromEntries(sides.map(side=>[side,inputs[side].valueAsNumber])),
    width:inputs.width.valueAsNumber,height:inputs.height.valueAsNumber,
  })
  const status = text => { if (live()) $('#nine-status').textContent=t(text) }
  const error = e => { if (live()) $('#err').textContent=errorText(e) }
  const valid = state => form.checkValidity() && state.margins.left+state.margins.right < Math.min(asset.width,state.width) &&
    state.margins.top+state.margins.bottom < Math.min(asset.height,state.height)
  function controls() {
    $('[data-nine=save]').disabled=busy||asset.approved||!current||equal(saved,current.margins)
    $('[data-nine=export]').disabled=busy||!current||!equal(saved,current.margins)
    for (const el of form.querySelectorAll('input,select')) el.disabled=busy
  }
  function guides(margins) {
    const source=$('.nine-guide-source')
    for (const side of sides) {
      const dimension = ['left','right'].includes(side) ? asset.width : asset.height
      source.style.setProperty('--nine-'+side, ((margins[side]||0) / dimension * 100) + '%')
    }
  }
  function schedule() {
    clearTimeout(timer)
    const ticket=++generation, state=draft()
    current=undefined
    controls()
    guides(state.margins)
    $('#err').textContent=''
    status('')
    if (!valid(state)) {
      error(Error(t('Margins must leave at least one center pixel on both source and target.')))
      return
    }
    status('Rendering…')
    timer=setTimeout(async()=>{
      try {
        const {result,version: seenVersion}=await api('nine_slice.preview',{assetId:asset.id,...state,expectedVersion:version})
        if (!live() || ticket!==generation) return
        $('#nine-source').src='data:image/png;base64,'+result.sourceData
        $('#nine-result').src='data:image/png;base64,'+result.data
        guides(result.metadata.margins)
        version=seenVersion
        current=state
        shown=state
        sizeCanvases()
        status(equal(saved,current.margins) ? 'Saved margins. Ready to export.' : 'Preview ready. Save margins before exporting.')
        controls()
      } catch(e) { if (ticket===generation) { status(''); error(e) } }
    },100)
  }
  form.addEventListener('submit',e=>e.preventDefault())
  form.addEventListener('input',e=>{ if(e.target.type==='number' && !busy) schedule() })
  form.addEventListener('click',async e=>{
    const key=e.target.closest('button')?.dataset.nine
    if (!key||busy||!current)return
    const snapshot=current
    busy=true
    controls()
    $('#err').textContent=''
    try {
      if (key==='save') {
        await change('nine_slice.save',{assetId:asset.id,margins:snapshot.margins,expectedVersion:version})
        if (live()) {
          version=getVersion()
          saved={...snapshot.margins}
        }
      } else if (equal(saved,snapshot.margins)) {
        const {result}=await api('nine_slice.export',{assetId:asset.id,width:snapshot.width,height:snapshot.height,target:inputs.target.value,expectedVersion:version})
        if (live()) { download(result); status('9-Slice ZIP downloaded.') }
      }
    } catch(e){error(e)}
    finally {
      busy=false
      if(live()) {
        controls()
        if (key==='save' && equal(saved,snapshot.margins)) schedule()
      }
    }
  })
  schedule()
}
