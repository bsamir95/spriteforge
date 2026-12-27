import { t, errorText } from './i18n.js'

// Deliberately one variant in the GUI. Batch recipes are available through the
// common core. A user selects an already-authored donor layer, not a generated effect.
export function openVariantOverlay({dialog,esc,api,change,project,s,back}) {
  const label=k=>esc(t(k)), opts=project.assets.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')
  const select=(name,key)=>'<label class="control">'+label(key)+'<select name="'+name+'"><option value="">'+label('Choose asset')+'</option>'+opts+'</select></label>'
  dialog('Layered variant transfer','layers',
    '<p>'+label('Transfer an authored overlay to matching artwork without flattening layers or animation.')+'</p>'+
    select('variantSource','Base asset')+select('variantDonor','Reviewed donor asset')+
    '<label class="control">'+label('Donor overlay layer')+'<select name="variantLayer"></select></label>'+
    '<label class="control">'+label('Variant name')+'<input name="variantName" maxlength="96"></label>'+
    '<label class="control">'+label('Frame mapping (donor frame numbers, zero-based)')+
    '<input name="variantFrames" placeholder="0,1,2"></label>'+
    '<label class="toggle"><input name="variantGrowth" type="checkbox">'+label('Allow one-pixel silhouette growth')+'</label>'+
    '<p class="muted">'+label('Every base frame must match the donor underneath the overlay exactly.')+'</p>'+
    '<div class="row" style="flex-wrap:wrap;gap:6px"><button type="button" style="white-space:normal;flex:1 1 130px" data-variant="preview">'+label('Preview edits')+'</button>'+
    '<button type="button" style="white-space:normal;flex:1 1 130px" data-variant="apply" disabled>'+label('Create edited copies (keep sources)')+'</button>'+
    '<button type="button" style="white-space:normal;flex:1 1 130px" data-variant="back">'+label('Kit Edit')+'</button></div>'+
    '<p id="variant-status" role="status"></p><div class="row"><span>'+label('Before')+' / '+label('After')+'</span><button type="button" data-variant="native">1×</button><button type="button" data-variant="zoom">3×</button></div><div id="variant-review" style="overflow:auto;max-height:50vh"></div>',
    undefined,undefined,true)
  const form=document.querySelector('#dialog-title').closest('form'),el=form.elements,$=q=>form.querySelector(q)
  const live=()=>form.isConnected&&s.projectId===project.id
  let busy=false,accepted=null
  const status=(key,params)=>{if(form.isConnected)$('#variant-status').textContent=t(key,params)}
  const fresh=()=>accepted&&live()&&accepted.expectedVersion===s.version
  const controls=()=>{
    for(const q of form.querySelectorAll('select,input,[data-variant=back]'))q.disabled=busy
    $('[data-variant=preview]').disabled=busy||!el.variantSource.value||!el.variantDonor.value||!el.variantLayer.value||!el.variantName.value.trim()||!el.variantFrames.value.trim()
    $('[data-variant=apply]').disabled=busy||!fresh()
  }
  const invalidate=()=>{accepted=null;$('#variant-review').replaceChildren();$('#err').textContent='';status('');controls()}
  const error=e=>{if(form.isConnected)$('#err').textContent=errorText(e)}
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
      }else{
        el.variantLayer.innerHTML=a.layers.map(l=>'<option value="'+esc(l.id)+'">'+esc(l.name)+'</option>').join('')
        if(a.layers.length)el.variantLayer.value=a.layers.at(-1).id
      }
    }catch(e){error(e)}finally{busy=false;if(form.isConnected)controls()}
  })
  form.addEventListener('click',async ev=>{
    const key=ev.target.closest('button')?.dataset.variant
    if(!key||busy)return
    if(key==='native'||key==='zoom'){const im=$('#variant-review img');if(im)im.style.width=im.naturalWidth*(key==='zoom'?3:1)+'px';return}
    if(key==='back')return back()
    if(!live())return error(Error(t('Project changed')))
    busy=true;controls()
    try{
      if(key==='preview'){
        invalidate()
        const vals=el.variantFrames.value.split(',').map(x=>x.trim())
        if(!vals.every(x=>/^\d+$/.test(x)))throw Error(t('Enter every donor frame number separated by commas.'))
        const chosen=el.variantLayer.selectedOptions[0]
        const recipe={version:1,variants:[{sourceAssetId:el.variantSource.value,donorAssetId:el.variantDonor.value,
          donorLayerId:el.variantLayer.value,name:el.variantName.value.trim(),layerName:chosen.textContent,
          frameMap:vals.map(Number),allowOnePixelGrowth:el.variantGrowth.checked}]}
        const expectedVersion=s.version
        const {result}=await api('workflow.variant_overlay_preview',{recipe,expectedVersion})
        if(!live())return
        accepted={recipe,expectedVersion,previewToken:result.previewToken}
        const img=document.createElement('img');img.src='data:image/png;base64,'+result.data;img.alt=t('Before and after, all mapped frames')
        img.style.cssText='display:block;max-width:none;image-rendering:pixelated;width:'+result.layout.columnWidth*6+'px'
        $('#variant-review').replaceChildren(img);status('Preview passed. Apply when ready.')
      }else if(key==='apply'){
        if(!fresh())throw Error(t('Preview again before applying.'))
        await change('workflow.variant_overlay_commit',accepted)
        if(!live())return
        accepted=null;status('Variant saved. Original artwork unchanged.')
      }
    }catch(e){accepted=null;error(e)}finally{busy=false;if(form.isConnected)controls()}
  })
  controls()
}
