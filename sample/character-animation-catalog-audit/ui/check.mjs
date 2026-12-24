import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import { mkdir, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {testServer} from '../../../scripts/test-server.js'
import {clipOrder,clipSettings} from '../../../core/clips.js'
import {decode} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/character-animation-catalog-audit/ui/evidence')
await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'sf-catalog-ui-')),browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
const report=process.env.SF_CATALOG_RESUME?JSON.parse(await readFile(join(out,'proof.json'),'utf8')):[],sha=b=>createHash('sha256').update(b).digest('hex')
const gallery=await readFile('docs/ANIMATION-GALLERY.md','utf8'),advertised=[...gallery.matchAll(/images\/animation-gallery\/([\w-]+)\.gif/g)].map(m=>m[1])
assert.equal(advertised.length,37)
const authored=await readFile('sample/character-stylized-walk-pro/art/styled-walk.spriteforge')
const authoredProof=JSON.parse(await readFile('sample/character-stylized-walk-pro/art/walk-art-proof.json','utf8'))
const cases=[
 {key:'farmer',label:'Farmer',locale:'en',viewport:1440,archetype:'farmer'},
 {key:'knight',label:'Temple Knight',locale:'en',viewport:1440,archetype:'temple-knight'},
 {key:'orc',label:'Orc',locale:'en',viewport:1440,archetype:'orc'},
 {key:'female',label:'Female traveler',locale:'az',viewport:390,archetype:'female'},
 {key:'authored',label:'Native eight view',locale:'en',viewport:1440,authored:true},
]
const sorted=a=>[...a].sort()
function expectedFrame(a,tag,time){
 const order=clipOrder(a,tag),duration=order.reduce((n,i)=>n+a.frames[i].duration,0),loop=clipSettings(a,tag)?.loop!==false
 const local=loop?time%duration:Math.min(time,duration-1)
 let sum=0
 return {index:order.find(i=>(sum+=a.frames[i].duration)>local)??order.at(-1),duration,loop}
}
try{
 for(const cfg of cases.filter(c=>(!process.env.SF_CATALOG_CASE||process.env.SF_CATALOG_CASE===c.key)&&(!process.env.SF_CATALOG_RESUME||!report.some(r=>r.class===c.key)))){
  const server=await testServer(join(temp,cfg.key+'.sqlite')),page=await browser.newPage({viewport:{width:cfg.viewport,height:cfg.viewport===390?844:1024},hasTouch:cfg.viewport===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
  try{
   if(cfg.locale==='az')await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=(key,args={})=>page.evaluate(async([k,a])=>(await import('/i18n.js')).t(k,a),[key,args])
   const btn=async(key,scope=page)=>scope.getByRole('button',{name:await t(key),exact:true})
   const api=(tool,args={})=>page.evaluate(async([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const watch=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const complete=async p=>{const res=await p,json=await res.json();assert.ok(json.ok,json.error?.message);return json}
   const versionReady=v=>page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),v)
   const dialog=page.getByRole('dialog')
   let group
   if(!cfg.authored){
    const newAsset=page.locator('#tabs [data-do=new]');await newAsset.click();await (await btn('Build your character')).click()
    await (await btn('Start from a built-in template',dialog)).click()
    await dialog.locator('[name=motion]').selectOption('modular-study')
    await dialog.locator('[name=facing]').selectOption('all')
    await dialog.locator('[name=archetype]').selectOption(cfg.archetype)
    await dialog.locator('[name=actionPack]').selectOption('extended')
    await page.screenshot({path:join(out,cfg.key+'-generator.png')})
    const generation=watch('generator.create_character');await (await btn('Generate',dialog)).click();const result=await complete(generation)
    await dialog.waitFor({state:'hidden'});await versionReady(result.version)
    group=result.result.directionSet.members
   }else{
    await page.locator('#project').click();await (await btn('Open editable project')).click()
    await dialog.locator('[name=projectFile]').setInputFiles({name:'styled-walk.spriteforge',mimeType:'application/json',buffer:authored})
    const opening=watch('project.import_file');await (await btn('Open project',dialog)).click();const opened=await complete(opening)
    await dialog.waitFor({state:'hidden'});await page.waitForFunction(id=>import('/app.js').then(a=>a.s.projectId===id),opened.result.id)
    group=authoredProof.group
    // Opening an existing authored source intentionally not a generated template.
    await page.evaluate(id=>import('/app.js').then(a=>a.action('open:'+id)),group.down)
   }
   console.log('GENERATED',cfg.key,Object.keys(group).length)
   await page.evaluate(async()=>{const a=await import('/app.js');if(a.s.mode!=='animation')await a.action('animation')})
   console.log('MODE',cfg.key)
   const assets={}
   for(const [dir,id] of Object.entries(group))assets[dir]=(await api('asset.inspect',{assetId:id})).result.asset
   console.log('ASSETS',cfg.key,Object.keys(assets))
   assert.equal(Object.keys(assets).length,cfg.authored?8:4)
   const tags=assets.down.clips.map(c=>c.tag)
   assert.deepEqual(sorted(tags),sorted(cfg.authored?['idle','walk']:advertised))
   for(const a of Object.values(assets))assert.deepEqual(sorted(a.clips.map(c=>c.tag)),sorted(tags))
   // Select down view using the actual inspector direction navigation.
   const navigate=async id=>page.evaluate(async id=>{
    const a=await import('/app.js')
    if(a.s.ins!=='properties')document.querySelector('[data-do=properties]').click()
    const choice=document.querySelector('.direction-nav [data-do="open:'+id+'"]')
    if(!choice)throw Error('Direction button unavailable '+id)
    choice.click()
    if(a.s.id!==id)throw Error('Direction button did not open '+id)
   },id)
   await navigate(group.down)
   console.log('NAV',cfg.key)
   const timeline=page.locator('#clip')
   const timelineOptions=await timeline.locator('option').evaluateAll(o=>o.map(x=>({value:x.value,label:x.textContent})))
   assert.deepEqual(sorted(timelineOptions.map(x=>x.value).filter(Boolean)),sorted(tags))
   const exercised=(cfg.key==='farmer'||cfg.authored)?tags:tags.filter(tag=>['idle','walk','heavy-attack','water','fish-wait','death'].includes(tag))
   const details=tags.map(tag=>{const order=clipOrder(assets.down,tag);return {tag,order,frames:order.length,loop:clipSettings(assets.down,tag).loop,duration:order.reduce((n,i)=>n+assets.down.frames[i].duration,0),firstDuration:assets.down.frames[order[0]].duration}})
   // Browser DOM controls are exercised in one page evaluation, avoiding
   // needless Playwright actionability waits on 200+ lazy timeline thumbnails.
   await page.evaluate(async details=>{
    const {s}=await import('/app.js')
    for(const r of details){
     let picker=document.querySelector('#clip');picker.value=r.tag;picker.dispatchEvent(new Event('change',{bubbles:true}))
     if(s.frame!==r.order[0]||s.clip!==r.tag)throw Error('Timeline first '+r.tag)
     if(r.order.length>1){document.querySelector('#dock [data-do=next]').click();if(s.frame!==r.order[1])throw Error('Timeline next '+r.tag);document.querySelector('#dock [data-do=prev]').click();if(s.frame!==r.order[0])throw Error('Timeline previous '+r.tag)}
     if(!document.querySelector('#dock [data-do=time]').textContent.includes(r.firstDuration+' ms'))throw Error('Timeline time '+r.tag)
    }
   },details.filter(d=>exercised.includes(d.tag)))
   console.log('TIMELINE',cfg.key,exercised.length,'/',details.length)
   // Board is the actual 4/8-view rendering control, tested for each tag.
   const before=(await api('workspace.inspect')).version
   await page.locator('#dock [data-do=directionBoard]').click();await dialog.waitFor()
   const boardTags=await dialog.locator('[name=tag] option').evaluateAll(o=>o.map(x=>({value:x.value,label:x.textContent})))
   assert.deepEqual(sorted(boardTags.map(x=>x.value).filter(Boolean)),sorted(tags))
   const figures=dialog.locator('figure');assert.equal(await figures.count(),Object.keys(group).length)
   // Stable card direction order is the actual directionEntries used by board.
   const boardDirs=await page.evaluate(()=>import('/app.js').then(a=>a.directionEntries(a.asset()).map(x=>x[0])))
   const expected=[]
   for(const tag of exercised){
    const max=Math.max(...boardDirs.map(d=>expectedFrame(assets[d],tag,0).duration))
    const samples=[...new Set([0,...boardDirs.map(d=>assets[d].frames[clipOrder(assets[d],tag)[0]].duration).filter(n=>n<max),max-1,max])]
    expected.push({tag,max,samples:samples.map(time=>({time,views:boardDirs.map(d=>({d,id:group[d],...expectedFrame(assets[d],tag,time)}))}))})
   }
   const boardChecks=await page.evaluate(async expected=>{
    const form=document.querySelector('dialog form'),seek=form.elements.seek,checks=[]
    for(const r of expected){
     form.elements.tag.value=r.tag;form.elements.tag.dispatchEvent(new Event('change',{bubbles:true}))
     if(Number(seek.max)!==r.max)throw Error('Board duration '+r.tag)
     for(const sample of r.samples){
      seek.value=String(sample.time);seek.dispatchEvent(new Event('input',{bubbles:true}))
      const seen=Array.from(form.querySelectorAll('figure')).map(f=>({frame:Number(f.querySelector('img').dataset.frame),hidden:f.querySelector('img').hidden,caption:f.querySelector('p[data-frame]').textContent,src:f.querySelector('img').src}))
      for(const [i,v]of sample.views.entries()){if(seen[i].frame!==v.index||seen[i].hidden||!seen[i].caption.includes(String(v.index+1))||!seen[i].caption.includes(String(v.duration))||!seen[i].src.includes(v.id))throw Error('Board frame '+r.tag+' '+v.d+' '+sample.time+' '+JSON.stringify({seen:seen[i],v}))}
      checks.push({tag:r.tag,time:sample.time,frames:seen.map(v=>v.frame)})
     }
     // The last sampled image per tag is actually decoded by Chromium, not
     // only an assigned URL. All boundary/seek coordinates above are checked.
     await Promise.all(Array.from(form.querySelectorAll('figure img')).map(im=>im.decode()))
    }
    return checks
   },expected)
   console.log('BOARD',cfg.key,boardChecks.length)
   // Representative loop and one-shot actual play, not just seeded seek.
   const rep=cfg.authored?['walk']:['walk','water','heavy-attack','fish-wait','death']
   const playback=[]
   for(const tag of rep){
    await dialog.locator('[name=tag]').selectOption(tag)
    await dialog.locator('[name=rate]').selectOption('4')
    const play=dialog.locator('[data-board-play]'),loop=assets.down.clips.find(c=>c.tag===tag).loop
    await play.click();await page.waitForFunction(()=>Number(document.querySelector('[data-board-time]').textContent.split(' / ')[0])>0)
    if(!loop){await page.waitForFunction(()=>document.querySelector('[data-board-play]').getAttribute('aria-pressed')==='false');assert.equal(Number(await dialog.locator('[name=seek]').inputValue()),Number(await dialog.locator('[name=seek]').getAttribute('max')))}
    else {await play.click();assert.equal(await play.getAttribute('aria-pressed'),'false')}
    playback.push({tag,loop,boardPlayed:true})
   }
   await dialog.locator('[name=tag]').selectOption('walk')
   await page.screenshot({path:join(out,cfg.key+'-board.png')})
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   assert.equal((await api('workspace.inspect')).version,before)
   // Real direction toggle, seek clip on each; no implicit creation.
   for(const [dir,id] of Object.entries(group)){
    await navigate(id)
    await page.locator('#clip').selectOption('walk')
    assert.equal(await page.evaluate(()=>import('/app.js').then(a=>a.s.frame)),clipOrder(assets[dir],'walk')[0])
   }
   // Edit real frame duration through dialog, observe exact metadata and Undo.
   await navigate(group.down)
   await page.locator('#clip').selectOption('walk')
   const frame=clipOrder(assets.down,'walk')[0],originalDuration=assets.down.frames[frame].duration,pngBefore=await api('render.preview',{assetId:group.down,frame})
   await (await btn('Frame settings')).click();await dialog.locator('[name=duration]').fill(String(originalDuration+17))
   const change=watch('timeline.frame');await (await btn('Save',dialog)).click();const changed=await complete(change);await versionReady(changed.version);await dialog.waitFor({state:'hidden'})
   assert.equal((await api('asset.inspect',{assetId:group.down})).result.asset.frames[frame].duration,originalDuration+17)
   assert.equal((await api('render.preview',{assetId:group.down,frame})).result.data,pngBefore.result.data)
   const undo=watch('history.undo');await page.locator('[data-do=undo]').click();const undone=await complete(undo);await versionReady(undone.version)
   assert.equal((await api('asset.inspect',{assetId:group.down})).result.asset.frames[frame].duration,originalDuration)
   assert.equal((await api('render.preview',{assetId:group.down,frame})).result.data,pngBefore.result.data)
   // Compare selected source frame native pixel hash across classes.
   const idle=clipOrder(assets.down,'idle')[0],idleBytes=Buffer.from((await api('render.preview',{assetId:group.down,frame:idle})).result.data,'base64')
   const unknownLabels=cfg.locale==='az'?boardTags.filter(v=>v.value&&v.value===v.label).map(v=>v.value):[]
   assert.deepEqual(errors,[])
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)
   report.push({class:cfg.key,locale:cfg.locale,viewport:cfg.viewport,directions:boardDirs,tags:tags.length,timelineOptions,boardTags,unknownLabels,actualTimelineTagsSelected:exercised.length,allLoadedTagDetails:details,elapsedSeekChecks:boardChecks.length,perViewChecks:boardChecks.length*boardDirs.length,boardChecks,representativePlayback:playback,directionToggleCount:Object.keys(group).length,frameEditUndo:true,previewReadOnly:true,idleSha256:sha(idleBytes),layerNames:assets.down.layers.map(l=>l.name),pageErrors:errors,overflow})
   console.log(JSON.stringify({class:cfg.key,tags:tags.length,directions:boardDirs.length,checks:boardChecks.length,perViewChecks:boardChecks.length*boardDirs.length,unknownLabels,frameEditUndo:true,overflow}))
   await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2))
  }finally{await page.close();await server.stop()}
 }
 const idleHashes=report.map(r=>r.idleSha256);assert.equal(new Set(idleHashes).size,idleHashes.length,'Class idle arts should not be identical')
}finally{await browser.close();await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:50})}
