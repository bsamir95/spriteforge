import {t as translate} from './i18n.js'

const reasons={
  'invalid-seeds':'Mark separate visible, unprotected pixels. Wanted marks must be inside the working selection.',
  'conflicting-seed-colors':'Wanted and unwanted colors are too similar. Choose more distinct marks or use the lasso.',
  'uncertain-seed':'A marked color is uncertain. Try another pixel.',
  'too-small':'The proposed region is too small. Mark another wanted tone.',
  'broad-region':'The proposed region is too broad. Add unwanted marks or limit the canvas selection.',
  'ambiguous-neighbor':'The region has an unclear connection to a neighboring part. Add a more specific unwanted mark.',
  'uncertain-boundary':'Too many boundary pixels are uncertain. Add better marks or use the lasso.',
}

export function openGuidedReference({asset,layer,sourceUrl,api,change,t=translate,sameTarget,refine,lasso}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const button=(key,onClick)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.addEventListener('click',onClick);return n}
  const modal=el('dialog'),work=el('section'),status=el('p'),summary=el('p')
  const title='Guided color selection'
  modal.setAttribute('aria-label',t(title))
  modal.style.cssText='width:min(580px,94vw);max-height:88vh;overflow:auto;padding:14px;box-sizing:border-box'
  status.setAttribute('role','status')
  summary.setAttribute('aria-live','polite')
  const figures=el('div');figures.style.cssText='display:flex;flex-wrap:wrap;gap:12px'
  const makeImage=(caption,alt)=>{
    const figure=el('figure'),image=el('img')
    figure.style.cssText='margin:0;max-width:100%;min-width:0'
    image.width=Math.max(144,Math.min(asset.width*4,240))
    image.style.cssText='display:block;max-width:100%;height:auto;image-rendering:pixelated;background:#45414c'
    image.alt=t(alt);figure.append(el('figcaption',caption),image)
    figures.append(figure);return {figure,image}
  }
  const source=makeImage('Current layer','Source sprite for guided color selection')
  const overlay=makeImage('Highlighted pixels','Guided selection overlay')
  source.image.src=sourceUrl;source.image.style.cursor='crosshair'
  const guide=el('div');guide.style.cssText='position:relative;width:fit-content;max-width:100%'
  source.image.replaceWith(guide);guide.append(source.image)
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const marks=svg('svg')
  marks.setAttribute('viewBox',`0 0 ${asset.width} ${asset.height}`)
  marks.setAttribute('aria-hidden','true')
  marks.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  guide.append(marks)

  const switching=el('div');switching.className='row';switching.style.flexWrap='wrap'
  let mode='foreground',foreground=[],background=[],reviewed=null,busy=false,sequence=0
  const wanted=button('Mark wanted color',()=>{mode='foreground';sync()})
  const unwanted=button('Mark unwanted color',()=>{mode='background';sync()})
  switching.append(wanted,unwanted)
  const coordinates=el('div');coordinates.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,110px));gap:8px'
  const number=(key,min,max,initial)=>{
    const n=el('input'),label=el('label',key)
    Object.assign(n,{type:'number',step:1,min,max,required:true,value:initial??''})
    n.setAttribute('aria-label',t(key));n.style.cssText='min-width:0;width:100%;min-height:44px;box-sizing:border-box'
    label.className='control';label.append(n);return {label,n}
  }
  const x=number('Seed X · px',0,asset.width-1),y=number('Seed Y · px',0,asset.height-1)
  coordinates.append(x.label,y.label)
  const place=button('Place guidance point',()=>{if(x.n.reportValidity()&&y.n.reportValidity())add([x.n.valueAsNumber,y.n.valueAsNumber])})
  const undo=button('Remove last color mark',()=>{(mode==='foreground'?foreground:background).pop();clear();sync()})
  const reset=button('Clear color marks',()=>{foreground=[];background=[];x.n.value=y.n.value='';clear();sync()})
  const pointActions=el('div');pointActions.className='row';pointActions.style.flexWrap='wrap'
  pointActions.append(place,undo,reset)
  const bound=el('input'),boundLabel=el('label','Limit to current canvas selection')
  bound.type='checkbox';bound.disabled=!asset.hasSelection;boundLabel.hidden=!asset.hasSelection
  boundLabel.className='toggle';boundLabel.prepend(bound)
  const options=el('details');options.append(el('summary','Guided selection options'))
  const inputs=el('div');inputs.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px'
  const cap=number('Maximum pixels',3,8192,1024),radius=number('Color radius',8,64,48),margin=number('Color separation',8,32,16)
  inputs.append(cap.label,radius.label,margin.label)
  const excludedLabel=el('label','Excluded colors (hex, comma separated)'),excluded=el('input')
  excludedLabel.className='control';excluded.type='text';excluded.placeholder='#112233, #445566'
  excluded.style.cssText='width:100%;min-width:0;min-height:44px;box-sizing:border-box'
  excludedLabel.append(excluded)
  options.append(inputs,excludedLabel,el('p','Smaller color radius or larger color separation leaves more uncertain pixels out. This is not material recognition.'))
  const parseColors=()=>excluded.value.trim()?excluded.value.trim().split(/[,\s]+/):[]

  function clear(){
    sequence++;reviewed=null;accept.disabled=true;refineButton.disabled=true
    overlay.figure.hidden=true;overlay.image.removeAttribute('src');status.textContent=''
  }
  function sync(){
    wanted.setAttribute('aria-pressed',String(mode==='foreground'));unwanted.setAttribute('aria-pressed',String(mode==='background'))
    wanted.classList.toggle('primary',mode==='foreground');unwanted.classList.toggle('primary',mode==='background')
    undo.disabled=!(mode==='foreground'?foreground:background).length
    scan.disabled=!(foreground.length&&background.length)
    summary.textContent=t('Wanted: {wanted}/8 · Unwanted: {unwanted}/12',{wanted:foreground.length,unwanted:background.length})
    marks.replaceChildren()
    for(const [points,kind,fill] of [[foreground,'circle','#66f6d7'],[background,'rect','#ff708d']])for(const [x,y] of points){
      const dot=svg(kind),shape=kind==='circle'?{cx:x+.5,cy:y+.5,r:.44}:{x:x+.06,y:y+.06,width:.88,height:.88}
      for(const [key,v] of Object.entries({...shape,fill,stroke:'#252332','stroke-width':.8,'vector-effect':'non-scaling-stroke'}))dot.setAttribute(key,v)
      marks.append(dot)
    }
    summary.append(' '+(foreground.length||background.length?t('Marked coordinates: {wanted} / {unwanted}',{wanted:foreground.map(p=>p.join(',')).join(' · ')||'–',unwanted:background.map(p=>p.join(',')).join(' · ')||'–'}):''))
  }
  function add(point){
    if(busy||!modal.open||!sameTarget())return
    const list=mode==='foreground'?foreground:background
    if([...foreground,...background].some(p=>p[0]===point[0]&&p[1]===point[1])){
      status.textContent=t('The marked pixels must be separate.');return
    }
    if(list.length===(mode==='foreground'?8:12)){
      status.textContent=t('The color mark limit has been reached. Remove a mark first.');return
    }
    list.push(point);x.n.value=point[0];y.n.value=point[1];clear();sync()
  }
  source.image.addEventListener('click',evt=>{
    const r=source.image.getBoundingClientRect();if(!r.width||!r.height)return
    add([Math.max(0,Math.min(asset.width-1,Math.floor((evt.clientX-r.left)*asset.width/r.width))),
      Math.max(0,Math.min(asset.height-1,Math.floor((evt.clientY-r.top)*asset.height/r.height)))])
  })
  for(const n of [x.n,y.n])n.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();place.click()}})
  for(const n of [cap.n,radius.n,margin.n,excluded,bound])n.addEventListener('input',()=>{clear();sync()})
  async function run(fn){
    if(busy||!modal.open||!sameTarget())return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true')
    try{await fn()}catch(error){if(modal.open){clear();status.textContent=t(error?.message??String(error))}}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy')}
  }
  const scan=button('Preview guided selection',()=>run(async()=>{
    clear();if(!foreground.length||!background.length)return
    if(![cap.n,radius.n,margin.n].every(n=>n.validity.valid)){
      status.textContent=t('Check the guided selection options.');return
    }
    const colors=parseColors()
    if(colors.length>16||colors.some(v=>!/^#[0-9a-f]{6}$/i.test(v))){
      status.textContent=t('Use up to 16 excluded colors in #rrggbb format.');return
    }
    const args={assetId:asset.id,layerId:layer.id,foreground:foreground.map(p=>[...p]),background:background.map(p=>[...p]),
      withinSelection:bound.checked,excludeColors:colors,maxPixels:cap.n.valueAsNumber,colorRadius:radius.n.valueAsNumber,margin:margin.n.valueAsNumber}
    const token=sequence,{result,version}=await api('reference_guided.preview',args)
    if(!modal.open||!sameTarget()||token!==sequence)return
    if(result.status!=='candidate'||!result.candidate){
      status.textContent=t(reasons[result.reason]??'No reliable part found. Try the lasso or choose another layer.');return
    }
    overlay.image.src='data:image/png;base64,'+result.data
    await overlay.image.decode()
    if(!modal.open||!sameTarget()||token!==sequence)return
    overlay.figure.hidden=false
    const metrics=result.metrics??{}
    status.textContent=t('{count} pixels proposed · {uncertain} uncertain colors omitted · {excluded} excluded pixels.',{count:result.candidate.pixels,uncertain:metrics.ambiguousPixels??0,excluded:metrics.excludedPixels??0})
    status.append(' '+t('Unknown material')+'. '+t('Inspect the highlighted boundary before confirming.'))
    reviewed={...args,expectedVersion:version,fingerprint:result.fingerprint}
    accept.disabled=false;refineButton.disabled=false
  }))
  const apply=edit=>run(async()=>{
    if(!reviewed)return
    await change('reference_guided.select',reviewed)
    modal.close();if(edit&&sameTarget())refine()
  })
  const accept=button('Use as canvas selection',()=>apply(false)),refineButton=button('Use and refine selection',()=>apply(true))
  accept.className='primary'
  const actions=el('div');actions.className='row';actions.style.cssText='flex-wrap:wrap;gap:8px;margin:12px 0'
  actions.append(scan,accept,refineButton)
  work.append(figures,el('p','Mark colors to keep and colors to leave out. Use the image or enter pixel coordinates.'),switching,coordinates,pointActions,summary,boundLabel,options,actions)
  const fallback=button('Switch to lasso',()=>{if(!busy&&sameTarget()){modal.close();lasso()}})
  const close=button('Close',()=>modal.close())
  modal.append(el('h2',title),el('p',layer.name),
    el('p','This experimental tool follows connected visible colors and leaves uncertain pixels out. It does not identify objects or materials.'),
    work,status,fallback,close)
  modal.addEventListener('close',()=>{sequence++;modal.remove()},{once:true})
  clear();sync();document.body.append(modal);modal.showModal()
}
