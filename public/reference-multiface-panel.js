import {t as translate,errorText} from './i18n.js'
import {supportsReferencePlane} from './reference-plane-panel.js'

const faces=[['front','Front face'],['right','Right face'],['top','Top face']]
export const supportsReferenceMultiface=assets=>assets?.some(a=>a.layers?.some(l=>supportsReferencePlane(a,l)))

export function openReferenceMultiface({asset,assets,api,change,sameProject,getVersion,t=translate}){
  const candidates=assets.filter(a=>a.layers?.some(l=>supportsReferencePlane(a,l)))
  if(!candidates.length)return
  const el=(tag,key,p)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key,p);return n}
  const modal=el('dialog'),head=el('div'),work=el('section'),status=el('p'),output=el('div')
  let busy=false,review=null
  const version=getVersion()
  modal.className='modular-dialog reference-multiface-dialog'
  modal.setAttribute('aria-label',t('Assemble three visible faces'))
  modal.style.cssText='width:min(780px,94vw);max-height:88vh;overflow:auto;box-sizing:border-box;padding:14px'
  head.className='modular-header'
  status.setAttribute('role','status')
  const grid=()=>{const g=el('div');g.style.cssText='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(124px,100%),1fr));gap:8px;min-width:0';return g}
  const btn=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.onclick=fn;return n}
  const field=(key,n)=>{const l=el('label',key);l.className='control';l.style.cssText='min-width:0';n.style.cssText='width:100%;min-width:0;min-height:44px;box-sizing:border-box';n.setAttribute('aria-label',t(key));l.append(n);return l}
  const checkbox=()=>{const n=el('input');n.type='checkbox';return n}
  const checkField=(key,n)=>{const l=el('label');l.style.cssText='display:flex;gap:8px;align-items:center;min-height:44px';n.style.cssText='width:20px;height:20px;flex:0 0 20px';l.append(n,el('span',key));return l}
  const name=el('input');Object.assign(name,{type:'text',required:true,maxLength:96,value:t('Assembled prop')})
  const numbers=[]
  const num=(g,key,value,min=0,max=256)=>{const n=el('input');Object.assign(n,{type:'number',value,min,max,required:true,step:1});n.oninput=()=>{invalidate();drawGuide()};g.append(field(key,n));numbers.push(n);return n}
  const geometry=grid()
  const cw=num(geometry,'Canvas width',64,2),ch=num(geometry,'Canvas height',64,2)
  const jx=num(geometry,'Shared corner X',36),jy=num(geometry,'Shared corner Y',23)
  const lx=num(geometry,'Left endpoint X',12),ly=num(geometry,'Left endpoint Y',23)
  const rx=num(geometry,'Right endpoint X',46),ry=num(geometry,'Right endpoint Y',15)
  const h=num(geometry,'Common upright height',22,2)
  const v=n=>n.valueAsNumber
  const fit=el('div');fit.style.cssText='max-width:100%;overflow:auto'
  const ns='http://www.w3.org/2000/svg',guide=document.createElementNS(ns,'svg')
  guide.setAttribute('aria-hidden','true');guide.style.cssText='max-width:100%;display:block;background:#293038'
  fit.append(guide)
  function drawGuide(){
    const w=v(cw),ht=v(ch),J=[v(jx),v(jy)],L=[v(lx),v(ly)],R=[v(rx),v(ry)],H=v(h)
    guide.replaceChildren()
    if(![w,ht,...J,...L,...R,H].every(Number.isFinite)||w<2||ht<2||w>256||ht>256)return
    guide.setAttribute('viewBox',`0 0 ${w} ${ht}`);guide.setAttribute('width',Math.min(w*2,160));guide.setAttribute('height',Math.min(w*2,160)*ht/w)
    const down=([x,y])=>[x,y+H],F=[L[0]+R[0]-J[0],L[1]+R[1]-J[1]]
    for(const [ps,fill] of [[[L,J,down(J),down(L)],'#cba876'],[[J,R,down(R),down(J)],'#9d765d'],[[L,J,R,F],'#edd498']]){
      const p=document.createElementNS(ns,'polygon');p.setAttribute('points',ps.map(x=>x.join(',')).join(' '));p.setAttribute('fill',fill);p.setAttribute('stroke','#27282e');p.setAttribute('stroke-width','.55');guide.append(p)
    }
  }
  const sourceFields=faces.map(([key,title])=>{
    const set=el('fieldset');set.style.cssText='min-width:0;margin:0 0 10px';set.append(el('legend',title))
    const a=el('select'),l=el('select'),g=grid(),r=grid()
    a.replaceChildren(...candidates.map(a=>new Option(a.name,a.id)))
    a.value=asset&&candidates.some(x=>x.id===asset.id)?asset.id:candidates[0].id
    g.append(field('Face source sprite',a),field('Face source layer',l))
    const x=num(r,'Face source X',0,0,255),y=num(r,'Face source Y',0,0,255),w=num(r,'Face source width',2,2),h=num(r,'Face source height',2,2)
    function selectSource(){
      const source=candidates.find(n=>n.id===a.value)
      l.replaceChildren(...source.layers.filter(l=>supportsReferencePlane(source,l)).map(l=>new Option(l.name,l.id)))
      x.value=y.value='0';w.value=source.width;h.value=source.height
      invalidate()
    }
    a.onchange=selectSource;l.onchange=()=>invalidate()
    set.append(g,r)
    return {key,set,selectSource,args:()=>({assetId:a.value,layerId:l.value,sourceRect:{x:v(x),y:v(y),width:v(w),height:v(h)}})}
  })
  const declared=checkbox(),accepted=checkbox()
  const confirm=checkField('I reviewed all three faces and spatial metadata',accepted)
  const zoom=el('select');for(const z of [1,2,4])zoom.append(new Option(z+'×',String(z)))
  function sync(){confirm.style.display=review?'flex':'none';preview.disabled=busy||!declared.checked;save.disabled=busy||!accepted.checked||!review}
  function invalidate(){fitStatus.textContent='';review=null;accepted.checked=false;output.replaceChildren();status.textContent='';sync()}
  function verify(){if(!modal.open||!sameProject()||getVersion()!==version)throw Error(t('Three-face sources changed. Reopen the assembly panel.'))}
  async function run(fn){
    if(busy||!modal.open)return
    busy=true;work.inert=true;modal.setAttribute('aria-busy','true');sync()
    try{await fn()}catch(e){if(modal.open){invalidate();status.textContent=errorText(e)}}
    finally{busy=false;work.inert=false;modal.removeAttribute('aria-busy');sync()}
  }
  const fitStatus=el('p');fitStatus.setAttribute('role','status')
  const fitButton=btn('Fit geometry to selected face sizes',()=>{
    fitStatus.textContent=''
    try{
      verify()
      const source=sourceFields.map(f=>f.args())
      for(const {assetId,sourceRect:r} of source){
        const a=candidates.find(a=>a.id===assetId)
        if(!Object.values(r).every(Number.isInteger)||r.x<0||r.y<0||r.width<2||r.height<2||r.x+r.width>a.width||r.y+r.height>a.height)
          throw Error(t('Enter valid native source rectangles before fitting.'))
      }
      const [front,right,top]=source.map(f=>f.sourceRect)
      if(front.height!==right.height)throw Error(t('Fit requires front and right source rectangles of equal height.'))
      if(top.width*2<front.width||top.width>front.width*2)throw Error(t('Fit requires top width between half and twice front width.'))
      const w=front.width+right.width,H=front.height+top.height
      if(w>256||H>256)throw Error(t('The selected faces cannot fit a 256 pixel canvas without resizing.'))
      const px=Math.min(4,Math.floor((256-w)/2)),py=Math.min(4,Math.floor((256-H)/2))
      const cornerX=px+front.width,cornerY=py+top.height
      for(const [input,val] of [[cw,w+px*2],[ch,H+py*2],[jx,cornerX],[jy,cornerY],[lx,px],[ly,cornerY],[rx,px+w],[ry,py],[h,front.height]])input.value=val
      invalidate();drawGuide()
      fitStatus.textContent=t('Geometry fitted from rectangle sizes only. Adjust the slopes if needed, then preview and review.')
    }catch(e){fitStatus.textContent=errorText(e)}
  })
  const preview=btn('Preview three-face assembly',()=>void run(async()=>{
    verify();invalidate()
    if(!name.value.trim()||![name,...numbers].every(n=>n.reportValidity())||!numbers.every(n=>Number.isInteger(v(n))))throw Error(t('Enter a name and valid native pixel coordinates.'))
    const args={name:name.value.trim(),planar:true,canvas:{width:v(cw),height:v(ch)},geometry:{joint:[v(jx),v(jy)],left:[v(lx),v(ly)],right:[v(rx),v(ry)],height:v(h)},faces:Object.fromEntries(sourceFields.map(f=>[f.key,f.args()])),expectedVersion:version}
    const {result:r,version:seen}=await api('reference_multiface.preview',args)
    verify();if(seen!==version)throw Error(t('Three-face sources changed. Reopen the assembly panel.'))
    const f=el('figure'),im=el('img'),sc=el('div')
    f.style.cssText='margin:0;max-width:100%';sc.style.cssText='max-width:100%;overflow:auto'
    im.src='data:image/png;base64,'+r.after;im.alt=t('Assembled visible faces')
    im.style.cssText='display:block;max-width:none;image-rendering:pixelated;background:#455047'
    zoom.onchange=()=>{im.style.width=args.canvas.width*Number(zoom.value)+'px';im.style.height=args.canvas.height*Number(zoom.value)+'px'};zoom.onchange()
    sc.append(im);f.append(el('figcaption','Assembled visible faces'),sc)
    output.append(field('Pixel comparison zoom',zoom),f)
    for(const [key,title] of faces){
      const m=r.metrics.faces[key]
      output.append(el('p','{face}: {source} source · {target} projected · {lost} dropped · {rare} rare pixels lost',{face:t(title),source:m.sourceTexels,target:m.projectedTexels,lost:m.droppedSourceTexels,rare:m.rareColorTexelsLost}))
    }
    if(r.metadataNeedsReview)output.append(el('p','New asset: review pivot, anchors and collision manually before game export.'))
    review={...args,approved:true,fingerprint:r.fingerprint}
    status.textContent=t('Review the complete preview. Source artwork is unchanged.');sync()
  }))
  const save=btn('Save assembled editable asset',()=>void run(async()=>{if(!review||!accepted.checked)return;verify();await change('reference_multiface.apply',review,true);modal.close()}))
  save.className='primary'
  name.oninput=declared.onchange=()=>invalidate();accepted.onchange=sync
  head.append(el('h2','Assemble three visible faces'),btn('Close',()=>modal.close()))
  work.append(field('New asset name',name),...sourceFields.map(s=>s.set),el('p','Use absolute output coordinates. The left and right endpoints sit at or above the shared corner; both upright faces must match their selected widths and common height.'),fitButton,fitStatus,geometry,fit,checkField('I confirm these are three visible flat faces',declared),preview,status,output,confirm,save)
  modal.append(head,el('p','Choose fully opaque, isolated rectangles for the front, right and top. SpriteForge joins existing pixels without inferring hidden geometry or changing lighting.'),work)
  sourceFields.forEach(f=>f.selectSource());drawGuide();sync()
  modal.addEventListener('close',()=>modal.remove(),{once:true})
  document.body.append(modal);modal.showModal()
}
