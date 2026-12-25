import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const bytes=await readFile('sample/character-native-action-pro/pickup-side/floor-pickup.spriteforge')
const sourceId='b3ede966-a29'
const output=process.argv[2]??'output/human-hybrid-authoring-pro/canvas-rig'
await mkdir(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH,args:['--no-sandbox']})
const evidence=[]
const near=(a,b,eps=.006)=>assert.ok(Math.abs(a-b)<=eps,`${a} differs from ${b}`)
try {
 for(const width of [1440,390]){
  const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(30000)
  const cdp=az?await page.context().newCDPSession(page):null
  try {
   const call=async(tool,args={})=>{
    const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(r.ok,`${tool}: ${r.error?.message}`);return r
   }
   const projectId=(await call('project.import_file',{data:bytes.toString('base64')})).result.id
   const original=(await call('asset.inspect',{projectId,assetId:sourceId})).result.asset
   const assetId=(await call('asset.duplicate',{projectId,assetId:sourceId,name:'Manual rotation and IK test'})).result.assetId
   const edit=(tool,args={})=>call(tool,{projectId,assetId,...args})
   const inspect=async()=>(await edit('asset.inspect')).result.asset
   const version=async()=>(await call('workspace.inspect',{projectId})).version
   const solve=async index=>(await edit('skeleton.inspect_pose',{index})).result
   const joint=async(index,boneId)=>(await solve(index)).joints.find(j=>j.boneId===boneId)
   const rendered=async frame=>(await edit('render.preview',{frame})).result.data
   // Rotated parent and explicit limit prove a real local FK edit, not a
   // world-space rotation of the entire sprite.
   await edit('skeleton.pose',{index:0,boneId:'torso',degrees:30})
   await edit('skeleton.pose',{index:0,boneId:'head',degrees:5})
   await edit('skeleton.rotation_limits',{boneId:'head',limits:{min:-25,max:25}})
   // The existing relative IK attachment is deliberately rotated by changing
   // the reference hand's FK key, not the texture or its relative offset.
   const oldNear=original.frames[13].bonePose['near-hand']
   await edit('skeleton.pose',{index:13,boneId:'near-hand',...oldNear,degrees:oldNear.degrees-15})
   const baseline=await inspect()
   const originalPictures=await Promise.all([0,10,13].map(rendered))
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url+'/?project='+projectId+'&asset='+assetId)
   await page.waitForFunction(([p,id])=>import('/app.js').then(({s,asset})=>s.projectId===p&&asset()?.id===id),[projectId,assetId])
   const action=name=>page.locator('[data-do="'+name+'"]')
   const ready=async()=>page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
   const synced=async v=>{await page.waitForFunction(v=>import('/app.js').then(({s})=>s.version===v),v);await ready()}
   const setFrame=async index=>{await action('frame:'+index).click();await page.waitForFunction(i=>import('/app.js').then(({s})=>s.frame===i),index);await ready()}
   await action('animation').click()
   if(az)await action('tracks').click()
   await ready();await action('rigEdit').click()
   await page.locator('#rigOperation').selectOption('rotate')
   await page.locator('#rigBone').selectOption('head')
   let rect=await page.locator('#board').boundingBox()
   while(rect.width/32<5){await action('in').click();rect=await page.locator('#board').boundingBox()}
   const handle=async op=>{
    await page.waitForFunction(op=>JSON.parse(document.querySelector('#skeleton-overlay').dataset.rigHandle??'{}').operation===op,op)
    return JSON.parse(await page.locator('#skeleton-overlay').getAttribute('data-rig-handle'))
   }
   const screen=async p=>{const r=await page.locator('#board').boundingBox();return{x:r.x+(p.x+.5)*r.width/32,y:r.y+(p.y+.5)*r.height/32,px:r.width/32,py:r.height/32}}
   const down=async p=>{
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:p.x,y:p.y,id:1}]})
    else {await page.mouse.move(p.x,p.y);await page.mouse.down()}
   }
   const move=async p=>{
    if(cdp)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:p.x,y:p.y,id:1}]})
    else await page.mouse.move(p.x,p.y,{steps:3})
   }
   const up=async()=>cdp?cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}):page.mouse.up()
   const response=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const withUndo=async(before,frame,image)=>{
    const v=await version()
    const pending=response('history.undo')
    await action('undo').click()
    const undone=await(await pending).json();assert.ok(undone.ok,undone.error?.message)
    await synced(v+1)
    assert.equal(await version(),v+1)
    assert.deepEqual((await inspect()).frames,before.frames)
    assert.equal(await rendered(frame),image)
   }
   const start=await version()
   const h=await handle('rotate'),j=await joint(0,'head')
   near(j.localRotation,5);near(j.angle,35)
   const from=await screen(h),delta=Math.PI/3,dx=h.x-j.x,dy=h.y-j.y
   const to=await screen({x:j.x+dx*Math.cos(delta)-dy*Math.sin(delta),y:j.y+dx*Math.sin(delta)+dy*Math.cos(delta)})
   await down(from);await move(to)
   assert.equal(await version(),start,'FK preview wrote before release')
   const during=await page.locator('.rig-live').textContent()
   assert.match(during,/25°/)
   await page.screenshot({path:join(output,'rotation-guide-'+width+'.png')})
   const rx=response('skeleton.pose');await up();const r=await rx
   assert.ok((await r.json()).ok)
   const args=r.request().postDataJSON().args
   assert.equal(args.boneId,'head');assert.equal(args.degrees,25);assert.equal(args.expectedVersion,start)
   await synced(start+1)
   const after=await joint(0,'head')
   near(after.x,j.x);near(after.y,j.y);near(after.localRotation,25);near(after.angle,55)
   assert.notEqual(await rendered(0),originalPictures[0])
   assert.deepEqual((await inspect()).frames.slice(1),baseline.frames.slice(1));assert.deepEqual((await inspect()).layers,baseline.layers)
   await page.screenshot({path:join(output,'rotation-result-'+width+'.png')})
   await withUndo(baseline,0,originalPictures[0])
   // Rotate in the opposite direction, then cancel while pointer is captured.
   const hc=await handle('rotate'),jc=await joint(0,'head'),fc=await screen(hc)
   const dcx=hc.x-jc.x,dcy=hc.y-jc.y,cancelTarget=await screen({x:jc.x+dcx*Math.cos(-delta)-dcy*Math.sin(-delta),y:jc.y+dcx*Math.sin(-delta)+dcy*Math.cos(-delta)})
   const cancelFK=await version()
   await down(fc);await move(cancelTarget)
   assert.match(await page.locator('.rig-live').textContent(),/-25°/)
   await page.keyboard.press('Escape');await up()
   assert.equal(await version(),cancelFK);assert.deepEqual((await inspect()).frames,baseline.frames)
   // Use the actual end joint to establish a new world-space IK target.
   await page.locator('#rigOperation').selectOption('ik')
   await page.locator('#rigChain').selectOption('near-grip')
   const p0=await handle('ik'),screen0=await screen(p0),v0=await version()
   assert.equal(baseline.frames[0].ikTargets,undefined)
   await down(screen0);await move({...screen0,x:screen0.x+screen0.px})
   assert.equal(await version(),v0)
   const creation=response('skeleton.target');await up();assert.ok((await(await creation).json()).ok);await synced(v0+1)
   const pinned=(await inspect()).frames[0].ikTargets['near-grip']
   near(pinned[0],p0.x+1);near(pinned[1],p0.y)
   assert.ok((await solve(0)).contacts.every(c=>c.error<.01))
   assert.notEqual(await rendered(0),originalPictures[0])
   await withUndo(baseline,0,originalPictures[0])
   // Existing native world-space target. Preserve both planted feet and the
   // other hand; the whole proposal must satisfy all active IK chains.
   await setFrame(10)
   const world=await handle('ik'),w=await screen(world),beforeWorld=await inspect(),vw=await version()
   await down(w);await move({...w,x:w.x+w.px})
   assert.equal(await version(),vw)
   const req=response('skeleton.target');await up();const worldResult=await req
   assert.ok((await worldResult.json()).ok)
   const sent=worldResult.request().postDataJSON().args
   assert.equal(sent.expectedVersion,vw);assert.equal(sent.chainId,'near-grip')
   near(sent.target[0],19);near(sent.target[1],24)
   await synced(vw+1)
   const worldAfter=await inspect(),worldSolved=await solve(10)
   assert.ok(worldSolved.contacts.every(c=>c.error<.01))
   for(const [id,p] of Object.entries(beforeWorld.frames[10].ikTargets))if(id!=='near-grip')assert.deepEqual(worldAfter.frames[10].ikTargets[id],p)
   assert.deepEqual(worldAfter.frames[10].bonePose,beforeWorld.frames[10].bonePose)
   assert.notEqual(await rendered(10),originalPictures[1])
   await page.screenshot({path:join(output,'ik-world-'+width+'.png')})
   await withUndo(beforeWorld,10,originalPictures[1])
   // Unreachable canvas target is visible as a rejected guide; no mutation.
   const originalTarget=await screen(await handle('ik')),outside=await screen({x:0,y:0}),vu=await version()
   await down(originalTarget);await move(outside)
   assert.match(await page.locator('.rig-live').textContent(),az?/rədd edildi/:/IK target rejected/)
   await up()
   assert.equal(await version(),vu);assert.deepEqual((await inspect()).frames,beforeWorld.frames)
   // FK mode abstains while active IK exists; the IK mode remains available.
   await page.locator('#rigOperation').selectOption('rotate')
   await page.locator('#rigBone').selectOption('head')
   await page.waitForFunction(()=>!document.querySelector('#skeleton-overlay').dataset.rigHandle)
   assert.match(await page.locator('.rig-edit-hint').textContent(),az?/FK fırlanması bağlıdır/:/FK rotation is disabled/)
   await page.locator('#rigOperation').selectOption('ik')
   await page.locator('#rigChain').selectOption('far-grip')
   // On a frame with a rotated reference (-15°), a world dx=1 must become
   // a local delta [cos(15°), sin(15°)] and keep align:true.
   await setFrame(13)
   const relative=await handle('ik'),rel=await screen(relative),beforeRelative=await inspect(),vr=await version()
   const ref=await joint(13,'near-hand');near(ref.angle,-15)
   await down(rel);await move({...rel,x:rel.x+rel.px})
   const linked=response('skeleton.target');await up();const linkedResult=await linked
   assert.ok((await linkedResult.json()).ok)
   const linkedArgs=linkedResult.request().postDataJSON().args
   assert.equal(linkedArgs.target.boneId,'near-hand');assert.equal(linkedArgs.target.align,true)
   near(linkedArgs.target.offset[0],-1+Math.cos(Math.PI/12));near(linkedArgs.target.offset[1],-5+Math.sin(Math.PI/12))
   await synced(vr+1)
   const contacts=await solve(13);assert.ok(contacts.contacts.every(c=>c.error<.01))
   near(contacts.joints.find(j=>j.boneId==='far-hand').angle,ref.angle)
   assert.notEqual(await rendered(13),originalPictures[2])
   await page.waitForFunction(()=>!document.querySelector('#toast').textContent)
   await page.screenshot({path:join(output,'ik-relative-'+width+'.png')})
   await withUndo(beforeRelative,13,originalPictures[2])
   // Cancel previews with Escape, including when the selector kept focus;
   // desktop stale checks additionally enforce optimistic revision.
   let tc=await screen(await handle('ik')),vc=await version()
   await down(tc);await move({...tc,x:tc.x+tc.px});await page.keyboard.press('Escape');await up()
   assert.equal(await version(),vc);assert.deepEqual((await inspect()).frames,beforeRelative.frames)
   let staleRejected=null
   if(!az){
    tc=await screen(await handle('ik'));await down(tc);await move({...tc,x:tc.x+tc.px})
    await edit('timeline.frame',{index:13,action:'update',duration:325})
    const concurrent=await version(),stale=response('skeleton.target');await up();const staleResult=await(await stale).json()
    assert.equal(staleResult.ok,false);assert.equal(staleResult.error.code,'CONFLICT')
    await synced(concurrent);assert.equal(await version(),concurrent)
    const a=await inspect();assert.equal(a.frames[13].duration,325)
    assert.deepEqual(a.frames[13].ikTargets,beforeRelative.frames[13].ikTargets);staleRejected=true
   }
   // Source and neutral artwork remain exact, all pose changes undoable.
   assert.deepEqual((await call('asset.inspect',{projectId,assetId:sourceId})).result.asset,original)
   assert.deepEqual(errors,[])
   evidence.push({width,locale:az?'az':'en',pointer:az?'touch':'mouse',source:sourceId,
    fk:{parentDegrees:30,localBefore:5,localAfter:25,limit:25,worldAfter:55},
    worldTarget:sent.target,newTarget:pinned,relativeTarget:linkedArgs.target,
    relativeAnchorDegrees:ref.angle,contactErrors:contacts.contacts.map(c=>c.error),
    unreachableNoWrite:true,escapeNoWrite:true,undoExact:true,staleRejected,sourceExact:true})
   console.log('PASS',width,az?'touch AZ':'mouse EN','FK rotation, world and bone-relative IK, invalid/cancel/undo')
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(output,'proof.json'),JSON.stringify(evidence,null,2)+'\n')
}finally{await browser.close()}
