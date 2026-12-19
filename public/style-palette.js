import { t,errorText } from './i18n.js'

const schema='spriteforge.linked-palettes.v1'
const has=(o,k)=>Object.hasOwn(o,k)
const hex=s=>typeof s==='string'&&/^#[\da-f]{6}$/i.test(s)
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c])

export async function openStylePalette({api,dialog,refresh,download}) {
  let data=await api('style_family.palette')
  let baseline=Object.fromEntries(data.result.styles.map(({id,overrides})=>[id,overrides]))
  let draft=structuredClone(baseline), current='cartoon', busy=false
  const label=s=>escape(t(s))
  const btn=(cmd,title)=>`<button type="button" data-palette="${cmd}">${label(title)}</button>`
  dialog('Linked style palettes','palette',
    '<p>'+label('Set colors once for every linked asset in this project.')+'</p>'+
    '<label class="control">'+label('Linked style')+
    '<select id="family-palette-style">'+data.result.styles.map(({id,label:n})=>`<option value="${id}">${label(n)}</option>`).join('')+'</select></label>'+
    '<div id="family-palette-roles" class="family-palette-roles"></div>'+
    '<div class="row family-buttons">'+btn('reset','Reset this palette')+btn('apply','Save project palettes')+btn('download','Download palette recipe')+'</div>'+
    '<label class="control">'+label('Load palette recipe')+
    '<input id="family-palette-file" type="file" accept=".json,application/json"></label>'+
    '<p id="family-palette-status" role="status"></p>',undefined,undefined,true)
  const root=document.querySelector('#dialog-title').closest('form')
  const $=sel=>root.querySelector(sel)
  const statuses=s=>{ $('#family-palette-status').textContent=t(s) }
  const compare=()=>data.result.styles.some(({id})=>data.result.roles.some(r=>(draft[id]?.[r]??null)!==(baseline[id]?.[r]??null)))
  const active=()=>data.result.styles.find(s=>s.id===current)
  function controls(){
    const dirty=compare()
    for(const el of root.querySelectorAll('input,select,button[data-palette]')) el.disabled=busy
    $('[data-palette=apply]').disabled=busy||!dirty
    $('[data-palette=download]').disabled=busy||dirty
    $('[data-palette=reset]').disabled=busy||!Object.keys(draft[current]??{}).length
  }
  function draw(){
    $('#family-palette-style').value=current
    $('#family-palette-roles').innerHTML=data.result.roles.map(role=>{
      const name=label(role.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase()))
      const color=draft[current]?.[role]??active().defaults[role]
      return `<label class="control">${name}<input type="color" data-role="${role}" value="${color}"></label>`
    }).join('')
    controls()
  }
  function cleanRecipe(){
    return {schema,palettes:Object.fromEntries(Object.entries(draft).filter(([,v])=>Object.keys(v).length))}
  }
  async function reload(){
    data=await api('style_family.palette')
    baseline=Object.fromEntries(data.result.styles.map(({id,overrides})=>[id,overrides]))
    draft=structuredClone(baseline)
    draw()
  }
  root.addEventListener('submit',e=>e.preventDefault())
  $('#family-palette-style').onchange=e=>{current=e.target.value;draw()}
  root.addEventListener('input',e=>{
    const role=e.target.dataset?.role
    if(!role) return
    draft[current]??={}
    const color=e.target.value.toLowerCase()
    if(color===active().defaults[role])delete draft[current][role]
    else draft[current][role]=color
    statuses('Palette changes are not saved yet.')
    controls()
  })
  $('#family-palette-file').onchange=async(e)=>{
    $('#err').textContent=''
    const file=e.target.files?.[0]
    if(!file)return
    const version=data.version
    try {
      if(file.size>16384)throw Error(t('Choose a valid linked palette recipe.'))
      const x=JSON.parse(await file.text())
      const record=v=>v&&typeof v==='object'&&!Array.isArray(v)
      const allowed=new Set(data.result.styles.map(s=>s.id))
      if(!record(x)||x.schema!==schema||!record(x.palettes)||Object.keys(x).some(k=>!['schema','palettes'].includes(k))||
        Object.entries(x.palettes).some(([id,colors])=>!allowed.has(id)||!record(colors)||
          Object.entries(colors).some(([role,color])=>!data.result.roles.includes(role)||!hex(color))))
        throw Error(t('Choose a valid linked palette recipe.'))
      if(!root.isConnected||data.version!==version||busy)return
      draft=Object.fromEntries([...allowed].map(id=>[id,has(x.palettes,id)?x.palettes[id]:{}]))
      statuses('Palette recipe loaded. Save to apply it to this project.')
      draw()
    } catch(error) { if(root.isConnected)$('#err').textContent=errorText(error) }
    finally{e.target.value=''}
  }
  root.addEventListener('click',async e=>{
    const action=e.target.closest('button')?.dataset.palette
    if(!action||busy)return
    $('#err').textContent=''
    if(action==='reset'){draft[current]={};statuses('Palette changes are not saved yet.');draw();return}
    busy=true
    controls()
    try{
      if(action==='apply'){
        await api('style_family.palette_import',{recipe:cleanRecipe(),expectedVersion:data.version},true)
        await refresh?.()
        if(root.isConnected){await reload();statuses('Project palettes saved.')}
      } else if(action==='download'){
        const r=await api('style_family.palette_export')
        if(root.isConnected)download(r.result)
      }
    }catch(error){
      if(root.isConnected && error.code==='CONFLICT') {
        try {
          await reload()
          if(root.isConnected)$('#err').textContent=t('Project palettes changed elsewhere. Review the current colors and try again.')
        } catch(refreshError) {if(root.isConnected)$('#err').textContent=errorText(refreshError)}
      } else if(root.isConnected)$('#err').textContent=errorText(error)
    }finally {busy=false;if(root.isConnected)controls()}
  })
  draw()
}
