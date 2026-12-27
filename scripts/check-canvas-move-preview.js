import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
import {PNG} from 'pngjs'
const out=resolve(process.argv[2]??'/tmp/sf-canvas-move-proof');mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
const results=[]
try{
 for(const width of [1440,390]){
 const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:850},hasTouch:az})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const call=async(tool,args={})=>{const r=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tool,args})})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
 try{
 if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 const {result:{id:projectId}}=await call('project.create',{name:'Native drag probe'})
 const api=(tool,args={})=>call(tool,{...args,projectId})
 const {result:{asset}}=await api('asset.create',{name:'Three layer native probe',width:32,height:32})
 const assetId=asset.id,base=asset.layers[0].id
 const draw=(layerId,x,y,color,length=2)=>api('draw.pixel_runs',{assetId,layerId,runs:[{x,y,length,color}]})
 await draw(base,2,5,'#db4331');await draw(base,12,13,'#664422');await draw(base,8,10,'#253b45')
 const {result:{layerId}}=await api('layer.create',{assetId,name:'Active'})
 await api('draw.set_pixel',{assetId,layerId,x:8,y:10,color:'#20c0d080'});await api('draw.set_pixel',{assetId,layerId,x:9,y:10,color:'#20c0d080'});await draw(layerId,20,18,'#56c358')
 const {result:{layerId:upper}}=await api('layer.create',{assetId,name:'Upper'})
 await draw(upper,13,13,'#ffe38a',1)
 // The previous URL can still be marked ready while a mutation's new
 // image is being scheduled. Wait for the actual asset/frame/version-specific
 // URL (including playback's presented stamp), not for a self-equal old URL.
 const ready=()=>page.waitForFunction(async()=>{
  const a=await import('/app.js'),c=document.querySelector('#canvas')
  if(!a.asset()||!c)return false
  const expected=a.preview(a.s.id,a.s.frame,a.s.mode==='animation'&&a.s.solo?a.s.layer:'')
  return c.dataset.url===expected&&c.dataset.ready===expected&&c.dataset.presented===expected
 })
 const wait=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
 const version=async pending=>{const r=await(await pending).json();assert.ok(r.ok,r.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),r.version);await ready();return r.version}
 const pixels=selector=>page.locator(selector).evaluate(c=>[...c.getContext('2d').getImageData(0,0,c.width,c.height).data])
 const stage=(x,y)=>page.waitForFunction(([x,y])=>document.querySelector('#overlay').dataset.movePreview===x+','+y,[x,y])
 const native=async()=>PNG.sync.read(Buffer.from((await api('render.preview',{assetId})).result.data,'base64')).data
 await page.goto(server.url+'/?project='+projectId+'&asset='+assetId);await ready()
 const layer=page.locator('[data-do="selectLayer:'+layerId+'"]').first()
 if(!await layer.isVisible())await page.locator('[data-do="toggleright"]').click()
 await layer.click()
 if(az&&await page.locator('body').evaluate(b=>b.classList.contains('mobile-right')))await page.locator('[data-do="toggleright"]').click()
 await page.locator('[data-do="tool:select"]').click()
 const b=await page.locator('#canvas').boundingBox(),at=(x,y)=>[b.x+(x+.5)*b.width/32,b.y+(y+.5)*b.height/32]
 let p=wait('selection.create_mask')
 await page.mouse.move(...at(8,10));await page.mouse.down();await page.mouse.move(...at(9,10),{steps:2});await page.mouse.up()
 const initialVersion=await version(p),before=await native()
 await page.locator('[data-do="tool:move"]').click()
 await page.screenshot({path:join(out,width+'-before.png')})
 // Lower-layer red and same-layer green stay put. A partial-alpha target
 // blends over base, but opaque upper yellow wins at the second destination.
 await page.mouse.move(...at(8,10));await page.mouse.down();const started=performance.now();await page.mouse.move(...at(12,13),{steps:4})
 await stage(4,3);const coldMs=Math.round(performance.now()-started)
 assert.equal(await page.locator('#canvas').evaluate(c=>c.style.visibility),'hidden')
 const staged=await pixels('#overlay')
 await page.screenshot({path:join(out,width+'-during.png')})
 assert.equal((await api('workspace.inspect')).version,initialVersion)
 p=wait('selection.transform');await page.mouse.up();assert.equal(await version(p),initialVersion+1)
 assert.deepEqual(staged,await pixels('#canvas'),'exact visible RGBA')
 const final=await native(),rgba=(x,y)=>[...final.subarray((y*32+x)*4,(y*32+x+1)*4)]
 assert.deepEqual(rgba(2,5),[219,67,49,255]);assert.deepEqual(rgba(20,18),[86,195,88,255])
 assert.deepEqual(rgba(13,13),[255,227,138,255]);assert.deepEqual(rgba(8,10),[37,59,69,255])
 assert.notDeepEqual(rgba(12,13),[102,68,34,255])
 await page.screenshot({path:join(out,width+'-after.png')})
 // Undo restores source pixels and selection in one operation.
 await page.evaluate(()=>import('/app.js').then(a=>a.change('history.undo')))
 await ready();assert.deepEqual(await native(),before)
 const afterUndo=(await api('workspace.inspect')).version
 // Right-drag copy then cancel; the staged copy must preserve the source.
 await page.mouse.move(...at(8,10));await page.mouse.down({button:'right'});const hot=performance.now();await page.mouse.move(...at(12,13),{steps:4})
 await stage(4,3);const hotMs=Math.round(performance.now()-hot)
 const copied=await pixels('#overlay');assert.equal(copied[(10*32+8)*4+3],255)
 await page.keyboard.press('Escape');await page.mouse.up({button:'right'})
 assert.equal(await page.locator('#canvas').evaluate(c=>c.style.visibility),'')
 assert.equal((await api('workspace.inspect')).version,afterUndo);assert.deepEqual(await native(),before)
 // Slow preview: original remains visible while pending; pointer-up commits
 // immediately without waiting for the delayed preview. No late ghost.
 let intercepted=0
 await page.route('**/api/canvas-move-preview',async route=>{intercepted++;await new Promise(r=>setTimeout(r,300));try{await route.continue()}catch{}})
 await page.mouse.move(...at(8,10));await page.mouse.down();await page.mouse.move(...at(12,13),{steps:5})
 assert.equal(await page.locator('#canvas').evaluate(c=>c.style.visibility),'')
 p=wait('selection.transform');const release=performance.now();await page.mouse.up();await version(p);const commitMs=Math.round(performance.now()-release)
 await page.waitForTimeout(400)
 assert.ok(intercepted>=1&&intercepted<=2,'coalesced lookahead')
 assert.equal(await page.locator('#canvas').evaluate(c=>c.style.visibility),'')
 assert.equal(await page.locator('#overlay').evaluate(c=>c.dataset.movePreview),undefined)
 assert.deepEqual(await native(),final)
 // Another undo, then external write while the next preview is pending. The
 // captured version rejects stale commit; no extra revision is created.
 await page.unroute('**/api/canvas-move-preview')
 await page.evaluate(()=>import('/app.js').then(a=>a.change('history.undo')));await ready()
 await page.mouse.move(...at(8,10));await page.mouse.down();await page.mouse.move(...at(12,13),{steps:2});await stage(4,3)
 const external=await api('asset.update',{assetId,patch:{description:'External version'}})
 await page.mouse.up()
 await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),external.version)
 await ready();assert.deepEqual(await native(),before)
 assert.equal((await api('workspace.inspect')).version,external.version)
 // Copy commit is still the ordinary right-drag selection.transform. Then
 // ordinary no-selection layer movement remains exact and independently undoable.
 await page.mouse.move(...at(8,10));await page.mouse.down({button:'right'});await page.mouse.move(...at(12,13),{steps:4})
 await stage(4,3);const copyStage=await pixels('#overlay')
 p=wait('selection.transform');await page.mouse.up({button:'right'});assert.equal(await version(p),external.version+1)
 assert.deepEqual(copyStage,await pixels('#canvas'))
 await page.evaluate(()=>import('/app.js').then(a=>a.change('history.undo')));await ready()
 assert.deepEqual(await native(),before)
 await page.evaluate(id=>import('/app.js').then(a=>a.change('selection.create_mask',{assetId:id,mode:'clear'})),assetId);await ready()
 const noSelVersion=(await api('workspace.inspect')).version
 await page.mouse.move(...at(8,10));await page.mouse.down();await page.mouse.move(...at(12,13),{steps:4});await stage(4,3)
 const layerStage=await pixels('#overlay')
 p=wait('layer.update');await page.mouse.up();assert.equal(await version(p),noSelVersion+1)
 assert.deepEqual(layerStage,await pixels('#canvas'))
 await page.evaluate(()=>import('/app.js').then(a=>a.change('history.undo')));await ready()
 assert.deepEqual(await native(),before)
 assert.deepEqual(errors,[])
 results.push({width,locale:az?'az':'en',coldMs,hotMs,slowCommitMs:commitMs,slowPreviewDelayMs:300,intercepted,stagedExact:true,undo:true,cancel:true,stale:true,upperOcclusion:true,partialAlpha:true,copyCommit:true,wholeLayerMove:true})
 }finally{await page.close();await server.stop()}
 }
 writeFileSync(join(out,'result.json'),JSON.stringify(results,null,2)+'\n');console.log(JSON.stringify(results))
}finally{await browser.close()}
