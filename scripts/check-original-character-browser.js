import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {chromium} from 'playwright'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'
import {testServer} from './test-server.js'
const profileName=process.env.SF_BALANCED_BODY_PROFILE,artDirection=['1','B','C','rig'].includes(process.env.SF_ART_DIRECTION_PROFILE),rigProof=process.env.SF_ART_DIRECTION_PROFILE==='rig'
const fixture=rigProof?'sample/character-dimensional-rig-pro/native-skin':artDirection?('sample/character-art-direction-pro'+(process.env.SF_ART_DIRECTION_PROFILE==='B'?'/side-refinement':process.env.SF_ART_DIRECTION_PROFILE==='C'?'/side-refinement/occlusion-study':'')):profileName?'sample/character-balanced-body-pro':process.env.SF_CHARACTER_ART_FIXTURE??'sample/character-animation-original-pro/art',out=resolve(process.argv[2]??'output/original-character-browser')
await mkdir(out,{recursive:true})
const source=await readFile(join(fixture,rigProof?'canonical-skin.spriteforge':artDirection?'herbalist.spriteforge':profileName?'balanced-body-pro.spriteforge':'worker-original.spriteforge'))
const raw=JSON.parse(await readFile(join(fixture,'proof.json'),'utf8')),profile=profileName?raw.profiles.find(p=>p.id===profileName):null
if(profileName)assert.ok(profile,'Unknown native body profile')
const directions=['down','left','right','up']
const proof=artDirection?{assets:Object.fromEntries(directions.map(d=>[d,raw.records[d].assetId])),metrics:Object.fromEntries(directions.map(d=>[d,{layers:raw.records[d].layers}]))}:profile?{assets:Object.fromEntries(directions.map(d=>[d,profile.views[d].assets.dressed])),metrics:Object.fromEntries(directions.map(d=>[d,{layers:Object.keys(profile.views[d].layers.dressed)}]))}:raw
const expected=Object.fromEntries(await Promise.all(directions.map(async d=>[d,decode(await readFile(join(fixture,profileName?profileName+'-dressed-'+d+'.png':d+'.png')))])))
const [nativeW,nativeH]=profile?.canvas??[32,32],chosenColor=(artDirection||profileName)?'#fbe283':'#eac58a',chosenLayer=(artDirection||profileName)?'Torso':'Tunic'
const temp=await mkdtemp(join(tmpdir(),'sf-character-browser-'))
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
const report=[]
try{
 for(const width of [1440,390]){
  const db=join(temp,width+'.sqlite'),server=await testServer(db),sdk=studio({database:db}),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1040},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(20000)
  try{
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const t=(key,args={})=>page.evaluate(async ([k,a])=>(await import('/i18n.js')).t(k,a),[key,args])
   const b=async(key,root=page,args={})=>root.getByRole('button',{name:await t(key,args),exact:true})
   const p=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const done=async r=>{const res=await r,json=await res.json();assert.ok(json.ok,json.error?.message);return {json,args:res.request().postDataJSON().args}}
   const api=(tool,args={})=>page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
   const versionReady=v=>page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),v)
   const dialog=page.getByRole('dialog')
   await page.locator('#project').click()
   await (await b('Open editable project')).click()
   await dialog.locator('[name=projectFile]').setInputFiles({name:'worker-original.spriteforge',mimeType:'application/json',buffer:source})
   const incoming=p('project.import_file');await (await b('Open project',dialog)).click()
   const projectId=(await done(incoming)).json.result.id
   await dialog.waitFor({state:'hidden'});await page.waitForFunction(id=>import('/app.js').then(a=>a.s.projectId===id),projectId)
   const before=await api('workspace.inspect'),newAsset=await b('New asset')
   if(!await newAsset.isVisible())await page.locator('[data-do=toggleleft]').click()
   await newAsset.click();await (await b('Build your character')).click()
   await dialog.getByLabel(await t('Asset name'),{exact:true}).fill('Original worker editable pilot')
   for(const [dir,id] of Object.entries(proof.assets))await dialog.locator('select[name="'+dir+'"]').selectOption(id)
   assert.match(await dialog.locator('#custom-sources').textContent(),/4\/4/)
   const pre=p('character.preview_direction_set');await (await b('Preview four views',dialog)).click()
   const reviewed=await done(pre);assert.equal(reviewed.json.version,before.version)
   assert.equal(reviewed.json.result.diagnostics.distinctArtwork,4)
   assert.equal(reviewed.json.result.diagnostics.anchorsDiffer,false)
   assert.deepEqual((await sdk.call('character.preview_direction_set',reviewed.args)).result,reviewed.json.result)
   await dialog.getByRole('img',{name:await t('Front, left, right and back')}).waitFor()
   await dialog.getByRole('img',{name:await t('Front, left, right and back')}).scrollIntoViewIfNeeded()
   await page.screenshot({path:join(out,'constructor-'+width+'.png')})
   const dialogOverflow=await dialog.evaluate(n=>n.scrollWidth>n.clientWidth+1)
   await dialog.getByLabel(await t('Asset name'),{exact:true}).fill('Original worker reviewed')
   assert.ok(await (await b('Preview four views',dialog)).isVisible())
   const re=p('character.preview_direction_set');await (await b('Preview four views',dialog)).click();const again=await done(re)
   assert.equal(again.json.result.data,reviewed.json.result.data)
   const save=p('character.create_direction_set');await (await b('Create editable set',dialog)).click()
   const created=(await done(save)).json;await dialog.waitFor({state:'hidden'});await versionReady(created.version)
   assert.equal(created.version,before.version+1)
   const members=created.result.directionSet.members
   assert.deepEqual(Object.keys(members),['down','left','right','up'])
   const readAsset=async id=>(await api('asset.inspect',{assetId:id})).result.asset
   const render=async (id,frame=0,layerId)=>decode(Buffer.from((await sdk.call('render.preview',{projectId,assetId:id,frame,...(layerId?{layerId}:{})})).result.data,'base64'))
   for(const [dir,id] of Object.entries(members)){
    const a=await readAsset(id)
    assert.equal(a.layers.length,proof.metrics[dir].layers.length);assert.deepEqual([a.width,a.height],[nativeW,nativeH])
    assert.deepEqual((await render(id)).data,expected[dir].data)
    assert.deepEqual((await render(proof.assets[dir])).data,expected[dir].data)
   }
   await (await b('Animation')).click()
   const front=members.down
   const dup=p('timeline.frame');await (await b('Duplicate frame')).click();const duplicated=(await done(dup)).json;await versionReady(duplicated.version)
   await page.waitForFunction(()=>import('/app.js').then(a=>a.s.frame===1))
   const settings=p('timeline.frame');await (await b('Frame settings')).click()
   await dialog.getByLabel(await t('Duration · milliseconds'),{exact:true}).fill('240')
   await (await b('Save',dialog)).click();const timed=(await done(settings)).json;await dialog.waitFor({state:'hidden'});await versionReady(timed.version)
   const editedAsset=await readAsset(front);assert.equal(editedAsset.frames.length,2);assert.equal(editedAsset.frames[1].duration,240)
   const selected=editedAsset.layers.find(l=>l.name===chosenLayer)
   assert.ok(selected)
   const raster=await render(front,1,selected.id),full=await render(front,1)
   let target
   for(let y=(artDirection||profileName)?0:13;y<((artDirection||profileName)?nativeH:24)&&!target;y++)for(let x=(artDirection||profileName)?0:9;x<((artDirection||profileName)?nativeW:24);x++){
    const i=(y*nativeW+x)*4
    if(raster.data[i+3]===255&&raster.data.subarray(i,i+4).equals(full.data.subarray(i,i+4))&&raster.data.subarray(i,i+3).toString('hex')!==chosenColor.slice(1).toLowerCase()){target=[x,y];break}
   }
   assert.ok(target)
   const layer=page.locator('[data-layer="'+selected.id+'"]'),palette=page.locator('[data-do="pick:'+chosenColor+'" i]')
   if(!await layer.isVisible())await page.locator('[data-do=toggleright]').click()
   await layer.click()
   if(!await palette.isVisible())await page.locator('[data-do=toggleright]').click()
   await palette.click()
   if(az&&await page.locator('body').evaluate(n=>n.classList.contains('mobile-right')))await page.locator('[data-do=toggleright]').click()
   await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
   const c=page.locator('#canvas'),box=await c.boundingBox();assert.ok(box.width>nativeW)
   const edit=p('draw.stroke');await page.mouse.click(box.x+(target[0]+.5)*box.width/nativeW,box.y+(target[1]+.5)*box.height/nativeH)
   const stroke=await done(edit);assert.equal(stroke.args.assetId,front);assert.equal(stroke.args.layerId,selected.id);assert.equal(stroke.args.frame,1)
   await versionReady(stroke.json.version)
   const after=await render(front,1)
   let changed=0;for(let i=0;i<after.data.length;i+=4)if(!after.data.subarray(i,i+4).equals(full.data.subarray(i,i+4)))changed++
   assert.equal(changed,1);assert.deepEqual((await render(front,0)).data,expected.down.data)
   await page.screenshot({path:join(out,'frame-edit-'+width+'.png')})
   const undo=p('history.undo');await page.locator('[data-do=undo]').click();const undone=(await done(undo)).json;await versionReady(undone.version)
   assert.deepEqual((await render(front,1)).data,full.data)
   assert.equal((await readAsset(front)).frames[1].duration,240)
   const stateBefore=await api('workspace.inspect')
   await (await b('Animation preview board')).click()
   assert.equal(await dialog.locator('figure').count(),4)
   const seek=dialog.getByLabel(await t('Preview time'),{exact:true})
   const end=Number(await seek.getAttribute('max')),total=editedAsset.frames[0].duration+240;assert.equal(end,total)
   await seek.focus();await page.keyboard.press('Home')
   assert.equal(await dialog.locator('figure img[data-frame="0"]').count(),4)
   // Native timing is verified from recorded frame durations and actual board seek.
   await seek.evaluate((n,value)=>{n.value=value;n.dispatchEvent(new Event('input',{bubbles:true}))},String(editedAsset.frames[0].duration))
   assert.equal(await dialog.locator('figure img[data-frame="1"]').count(),1)
   assert.equal(await dialog.locator('figure').first().locator('p[data-frame]').textContent(),await t('Frame {frame} · {duration} ms',{frame:2,duration:end}))
   await page.screenshot({path:join(out,'preview-board-'+width+'.png')})
   const boardOverflow=await dialog.evaluate(n=>n.scrollWidth>n.clientWidth+1)
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   assert.equal((await api('workspace.inspect')).version,stateBefore.version)
   for(const [dir,id] of Object.entries(proof.assets))assert.deepEqual((await render(id)).data,expected[dir].data)
   assert.deepEqual(errors,[])
   report.push({nativeCanvas:[nativeW,nativeH],profile:rigProof?'canonical-32x32-rig-fit':artDirection?'herbalist-32x32-'+process.env.SF_ART_DIRECTION_PROFILE:profileName??'original-worker',width,locale:az?'az':'en',distinctViews:4,editableLayersPerView:proof.metrics.down.layers.length,source:'SDK-authored original art, UI constructor imported editable original project (not new UI drawing)',sourcePixelsExact:true,sdkPreviewExact:true,createRevision:1,reviewInvalidated:true,manualPixelChange:changed,manualFrame:stroke.args.frame,frameDurations:editedAsset.frames.map(f=>f.duration),previewBoardDuration:end,previewNoWrite:true,captionFrameExact:true,oneUndo:true,dialogOverflow,boardOverflow,uiDocumentOverflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)})
  }finally{await page.close();await sdk.close();await server.stop()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS: actual original character Build your character EN1440/AZ390, SDK parity, native manual animation edit and Undo.')
}finally{await browser.close();await rm(temp,{recursive:true,force:true})}
