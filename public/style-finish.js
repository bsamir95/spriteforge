import { t,errorText } from './i18n.js'

const schema='spriteforge.linked-style-recipe.v1'
const specs=[
  ['outline','Outline at 64 px',3],
  ['shadow','Shadow strength',.5],
  ['texture','Texture strength',1],
]
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])
const label=s=>escape(t(s))

export async function openStyleFinish({assetId,initialStyle='cartoon',api,dialog,download,refresh,back}) {
  let data=await api('style_family.look',assetId?{assetId}:{})
  const local=Boolean(assetId)
  let style=initialStyle, busy=false, draft, name='', caption=''
  const record=()=>data.result.styles.find(row=>row.id===style)
  const formId='style-look-form'
  const button=(cmd,text)=>'<button type="button" data-look="'+cmd+'">'+label(text)+'</button>'
  dialog(local?'This asset’s style finish':'Project style recipes','palette',
    '<section id="'+formId+'"><p>'+label(local?
      'These settings affect one look of this asset. Shared shapes stay linked. Leave a field empty to inherit the project setting.':
      'Save a color and finish recipe for one style. It applies to every linked asset in this project, unless an asset overrides a finish setting.')+'</p>'+
    '<label class="control">'+label('Linked style')+'<select id="style-look-style" aria-label="'+label('Linked style')+'">'+data.result.styles.map(s=>
      '<option value="'+s.id+'">'+label(s.label)+'</option>').join('')+'</select></label>'+
    '<div id="style-look-fields" class="family-palette-roles"></div>'+
    (!local?'<label class="control">'+label('Recipe name')+'<input id="style-look-name" maxlength="96"></label>'+
      '<div id="style-look-colors" class="family-palette-roles"></div>':'')+
    '<div class="row family-buttons">'+button('save',local?'Save this asset’s finish':'Apply project recipe')+button('reset','Clear finish overrides')+
      (!local?button('export','Download style recipe'):'')+(back?button('back','Back to linked styles'):'')+'</div>'+
    (!local?'<label class="control">'+label('Load style recipe')+
      '<input type="file" id="style-look-import" accept=".json,application/json"></label>':'')+
    '<p id="style-look-status" role="status"></p></section>',undefined,undefined,true)
  const root=document.querySelector('#'+formId)
  const form=root.closest('form')
  const $=q=>root.querySelector(q)
  const show=x=>{if(root.isConnected)$('#style-look-status').textContent=t(x)}
  const error=x=>{if(root.isConnected)form.querySelector('#err').textContent=errorText(x)}
  function resetDraft(){const row=record();draft={finish:{...(local?row.local:row.project)},colors:{...row.colorOverrides}};name=row.recipeName}
  function controls(){for(const el of root.querySelectorAll('input,select,button'))el.disabled=busy}
  function values(){
    const finish={}
    for(const el of root.querySelectorAll('[data-setting]')){
      if(el.value==='')continue
      if(!el.reportValidity())return
      finish[el.dataset.setting]=Number(el.value)
    }
    return finish
  }
  function draw(){
    const row=record()
    $('#style-look-style').value=style
    $('#style-look-fields').innerHTML=specs.map(([key,title,max])=>
      '<label class="control">'+label(title)+'<input type="number" data-setting="'+key+'" min="0" max="'+max+'" step="any" placeholder="'+
      ((local?row.project[key]:undefined)??row.defaults[key])+'" value="'+(draft.finish[key]??'')+'"></label>').join('')
    if(!local){
      $('#style-look-name').value=name
      $('#style-look-colors').innerHTML=data.result.roles.map(role=>{
        const title=role.replace(/[A-Z]/g,c=>' '+c.toLowerCase())
        return '<label class="control">'+label(title[0].toUpperCase()+title.slice(1))+
          '<input type="color" data-color-role="'+role+'" value="'+(draft.colors[role]??row.defaultColors[role])+'"></label>'
      }).join('')
    }
    controls()
  }
  resetDraft()
  draw()
  $('#style-look-style').onchange=e=>{style=e.target.value;resetDraft();caption='';draw();show(caption)}
  root.addEventListener('input',e=>{
    if(e.target.dataset.colorRole)draft.colors[e.target.dataset.colorRole]=e.target.value
    if(e.target.id==='style-look-name')name=e.target.value
  })
  if(!local)$('#style-look-import').onchange=async e=>{
    const f=e.target.files?.[0]
    if(!f)return
    const previous=data.version,selected=style
    try{
      if(f.size>16384)throw Error(t('Choose a valid style recipe.'))
      const recipe=JSON.parse(await f.text())
      const object=x=>x&&typeof x==='object'&&!Array.isArray(x)
      if(!object(recipe)||recipe.schema!==schema||!data.result.styles.some(s=>s.id===recipe.style)||
        typeof recipe.name!=='string'||!recipe.name.trim()||recipe.name.length>96||!object(recipe.colors)||!object(recipe.finish)||
        Object.keys(recipe).some(k=>!['schema','name','style','colors','finish'].includes(k))||
        Object.entries(recipe.colors).some(([k,v])=>!data.result.roles.includes(k)||typeof v!=='string'||!/^#[0-9a-f]{6}$/i.test(v))||
        Object.entries(recipe.finish).some(([k,v])=>!specs.some(([key,,max])=>k===key&&typeof v==='number'&&v>=0&&v<=max)))throw Error(t('Choose a valid style recipe.'))
      if(!root.isConnected||busy||data.version!==previous||style!==selected)return
      style=recipe.style
      name=recipe.name
      draft={colors:recipe.colors,finish:recipe.finish}
      draw()
      show('Recipe loaded. Apply to save it to this project.')
    }catch(e){error(e)}
    finally{e.target.value=''}
  }
  form.addEventListener('submit',e=>e.preventDefault())
  root.addEventListener('click',async e=>{
    const cmd=e.target.closest('button')?.dataset.look
    if(!cmd||busy)return
    form.querySelector('#err').textContent=''
    if(cmd==='reset'){draft.finish={};draw();show('Finish now inherits defaults. Save to apply.');return}
    busy=true
    controls()
    try {
      if(cmd==='back'){await back?.(style);return}
      // reportValidity requires enabled inputs on some browsers. Check validity explicitly.
      busy=false
      controls()
      const finish=values()
      busy=true
      controls()
      if(!finish)return
      if(cmd==='export'){
        const row=record()
        const dirty=['outline','shadow','texture'].some(k=>finish[k]!==row.project[k])||
          data.result.roles.some(r=>draft.colors[r]!==row.colorOverrides[r])
        if(dirty){show('Apply the project recipe before downloading.');return}
        const result=await api('style_family.recipe_export',{style,name:name.trim()||row.label,expectedVersion:data.version})
        if(root.isConnected)download(result.result)
        return
      }
      if(local)await api('style_family.finish_set',{assetId,style,finish,expectedVersion:data.version},true)
      else await api('style_family.recipe_apply',{recipe:{schema,style,name:name.trim()||record().label,colors:draft.colors,finish},expectedVersion:data.version},true)
      await refresh?.()
      data=await api('style_family.look',local?{assetId}:{})
      if(root.isConnected){resetDraft();draw();show('Style settings saved.')}
    }catch(e){
      if(e.code==='CONFLICT'){
        try{data=await api('style_family.look',local?{assetId}:{});if(root.isConnected){resetDraft();draw();show('Project changed. Review the current style settings and retry.')}}catch(x){error(x)}
      }else error(e)
    }finally{busy=false;if(root.isConnected)controls()}
  })
}
