import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'

const file = 'sample/character-native-action-pro/pickup-side/floor-pickup.spriteforge'
const bytes = await readFile(file)
const sourceId = 'b3ede966-a29'
const output = process.argv[2] ?? 'output/manual-animation-workflow-pro/canvas-rig'
await mkdir(output,{recursive:true})
const browser = await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH,args:['--no-sandbox']})
const proof = []
try {
  // A browser-driven editor test over an actual previously authored native rig.
  for (const width of [1440,390]) {
    const az = width === 390
    const server = await testServer()
    const page = await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
    page.setDefaultTimeout(45000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    try {
      const call = async (tool,args={}) => {
        const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
        assert.ok(r.ok,r.error?.message)
        return r
      }
      const projectId=(await call('project.import_file',{data:bytes.toString('base64')})).result.id
      const src=(await call('asset.inspect',{projectId,assetId:sourceId})).result.asset
      const assetId=(await call('asset.duplicate',{projectId,assetId:sourceId,name:'Manual rig pointer test'})).result.assetId
      const edit=(tool,args={})=>call(tool,{projectId,assetId,...args})
      const inspect=async()=>(await edit('asset.inspect')).result.asset
      const version=async()=>(await call('workspace.inspect',{projectId})).version
      const point=async(index,id)=>(await edit('skeleton.inspect_pose',{index})).result.joints.find(j=>j.boneId===id)
      // The test must not accidentally pass for an unrotated parent.
      await edit('skeleton.pose',{index:0,boneId:'torso',x:0,y:0,degrees:30})
      const original=await inspect()
      const before=(await edit('render.preview',{frame:0})).result.data
      if(az) await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
      await page.goto(server.url+'/?project='+projectId+'&asset='+assetId)
      await page.waitForFunction(([pid,id])=>import('/app.js').then(({s,asset})=>s.projectId===pid&&asset()?.id===id),[projectId,assetId])
      const cmd=(name)=>page.locator('[data-do="'+name+'"]')
      await cmd('animation').click()
      if(az) await cmd('tracks').click()
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
      await cmd('rigEdit').click()
      const mode=cmd('rigEdit')
      assert.equal(await mode.getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#rigBone').getAttribute('aria-label'),az?'Seçilmiş sümük':'Selected bone')
      const head=await point(0,'head')
      assert.ok(Math.abs(head.angle-30)<1e-8)
      const locate=async(j)=>{
        const r=await page.locator('#board').boundingBox()
        assert.ok(r)
        return {x:r.x+(j.x+.5)*r.width/original.width,y:r.y+(j.y+.5)*r.height/original.height,px:r.width/original.width,py:r.height/original.height}
      }
      const start=await version()
      let at=await locate(head)
      await page.mouse.click(at.x,at.y)
      assert.equal(await page.locator('#rigBone').inputValue(),'head')
      assert.equal(await version(),start,'selecting a joint wrote an edit')
      await cmd('rigBonePose').click()
      const dialog=page.getByRole('dialog')
      await dialog.locator('[name=boneId]').waitFor()
      assert.equal(await dialog.locator('[name=boneId]').inputValue(),'head','selected canvas bone not retained in numeric modal')
      await page.keyboard.press('Escape')
      await dialog.waitFor({state:'hidden'})
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
      at=await locate(head)
      while(at.px<3 || at.py<3) {
        await cmd('in').click()
        at=await locate(head)
      }
      console.log('START DRAG',width,at)
      // A free drag previews only the skeleton; commit exactly one FK edit.
      const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='skeleton.pose')
      await page.mouse.move(at.x,at.y)
      await page.mouse.down()
      await page.mouse.move(at.x+2*at.px,at.y+at.py,{steps:4})
      assert.equal(await version(),start,'drag preview wrote a revision before release')
      await page.mouse.up()
      const done=await pending
      const result=await done.json()
      assert.ok(result.ok,result.error?.message)
      const sent=done.request().postDataJSON().args
      assert.equal(sent.boneId,'head')
      assert.equal(sent.expectedVersion,start)
      assert.equal(sent.index,0)
      assert.ok(Math.abs(sent.x-(2*Math.cos(Math.PI/6)+Math.sin(Math.PI/6)))<.002)
      assert.ok(Math.abs(sent.y-(-2*Math.sin(Math.PI/6)+Math.cos(Math.PI/6)))<.002)
      await page.waitForFunction(v=>import('/app.js').then(({s})=>s.version>v),start)
      assert.equal(await version(),start+1)
      const moved=await point(0,'head')
      assert.ok(Math.abs(moved.x-head.x-2)<.002)
      assert.ok(Math.abs(moved.y-head.y-1)<.002)
      const updated=await inspect()
      assert.deepEqual(updated.frames.slice(1),original.frames.slice(1))
      assert.deepEqual(updated.layers,original.layers,'layer pixels/metadata were altered')
      assert.deepEqual(updated.frames[0].overrides,original.frames[0].overrides)
      assert.notEqual((await edit('render.preview',{frame:0})).result.data,before,'native pose did not change pixels')
      await page.screenshot({path:join(output,'rig-edit-'+width+'.png')})
      console.log('DRAW VERIFIED',width)
      // One undo restores all pixel and pose data. Explicit rig mode persists.
      const undoVersion=await version()
      await cmd('undo').click()
      await page.waitForFunction(v=>import('/app.js').then(({s})=>s.version>v),undoVersion)
      assert.deepEqual((await inspect()).frames,original.frames)
      assert.equal((await edit('render.preview',{frame:0})).result.data,before)
      // Escape while dragging cancels without accidentally committing paint.
      console.log('UNDO VERIFIED',width)
      const cancelVersion=await version()
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
      at=await locate(await point(0,'head'))
      await page.mouse.move(at.x,at.y);await page.mouse.down();await page.mouse.move(at.x+at.px,at.y+at.py,{steps:3});await page.keyboard.press('Escape');await page.mouse.up()
      assert.equal(await version(),cancelVersion)
      let staleRejected=false, panNoWrite=false, playbackNoWrite=false, protectedModeHidden=false
      if(!az) {
        // A concurrent user/agent update after pointerdown is never overwritten.
        const idlePose=(await inspect()).frames[0].bonePose
        at=await locate(await point(0,'head'))
        await page.mouse.move(at.x,at.y);await page.mouse.down();await page.mouse.move(at.x+at.px,at.y+at.py,{steps:3})
        await edit('timeline.frame',{index:0,action:'update',duration:205})
        const concurrentVersion=await version()
        const rejected=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='skeleton.pose')
        await page.mouse.up()
        const result=await (await rejected).json()
        assert.equal(result.ok,false);assert.equal(result.error.code,'CONFLICT')
        await page.waitForFunction(v=>import('/app.js').then(({s})=>s.version===v),concurrentVersion)
        assert.equal(await version(),concurrentVersion)
        assert.deepEqual((await inspect()).frames[0].bonePose,idlePose)
        assert.equal((await inspect()).frames[0].duration,205)
        staleRejected=true
        // The ordinary middle-button pan gesture never selects/drags bones.
        const b=await page.locator('#board').boundingBox()
        const panVersion=await version()
        const panBefore=await page.evaluate(()=>import('/app.js').then(({s})=>[s.dx,s.dy]))
        await page.mouse.move(b.x+b.width/2,b.y+b.height/2)
        await page.mouse.down({button:'middle'})
        await page.mouse.move(b.x+b.width/2+20,b.y+b.height/2+10,{steps:3})
        await page.mouse.up({button:'middle'})
        const panned=await page.locator('#board').boundingBox()
        const panAfter=await page.evaluate(()=>import('/app.js').then(({s})=>[s.dx,s.dy]))
        assert.deepEqual(panAfter, [panBefore[0]+20,panBefore[1]+10])
        assert.ok(panned.x>b.x && panned.y>b.y)
        assert.equal(await version(),panVersion)
        panNoWrite=true
        await cmd('fit').click()
      }
      // Actual authored IK frame is read-only for pointer movement; use numeric IK tool.
      await cmd('frame:10').click()
      await page.waitForFunction(()=>import('/app.js').then(({s})=>s.frame===10))
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
      const ikVersion=await version()
      at=await locate(await point(10,'head'))
      await page.mouse.move(at.x,at.y);await page.mouse.down();await page.mouse.move(at.x+at.px,at.y+at.py,{steps:3});await page.mouse.up()
      assert.equal(await page.locator('#rigBone').inputValue(),'head')
      assert.equal(await version(),ikVersion)
      assert.ok((await inspect()).frames[10].ikTargets)
      assert.equal(await page.locator('.rig-edit-hint').textContent(),az?'Aktiv IK hədəfləri olduqda oynaq sürüşdürülmür. IK hədəfini redaktə edin.':'Joint translation is disabled while IK targets are active. Use Edit IK target.')
      if(!az) {
        const playbackVersion=await version()
        await cmd('play').click()
        await page.waitForFunction(()=>Boolean(document.querySelector('[data-do="play"] svg.lucide-pause')))
        const box=await page.locator('#board').boundingBox()
        await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
        await cmd('play').click()
        assert.equal(await version(),playbackVersion)
        playbackNoWrite=true
      }
      // Select a paint tool to leave the explicit editing mode.
      await cmd('frame:0').click()
      await cmd('tool:pencil').first().click()
      assert.equal(await mode.getAttribute('aria-pressed'),'false')
      await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.ready&&c.dataset.ready===c.dataset.url})
      const beforePaint=await version()
      const r=await page.locator('#board').boundingBox()
      const painted=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='draw.stroke')
      await page.mouse.click(r.x+r.width*1.5/original.width,r.y+r.height*1.5/original.height)
      const draw=await (await painted).json();assert.ok(draw.ok,draw.error?.message)
      await page.waitForFunction(v=>import('/app.js').then(({s})=>s.version>v),beforePaint)
      assert.equal(await version(),beforePaint+1)
      if(!az) {
        await edit('asset.approve',{approved:true,confirm:true})
        await page.reload()
        await page.waitForFunction(()=>import('/app.js').then(({asset})=>asset()?.approved===true))
        await cmd('animation').click()
        assert.equal(await cmd('rigEdit').count(),0)
        assert.equal(await cmd('skeletonOverlay').count(),1)
        protectedModeHidden=true
      }
      assert.deepEqual((await call('asset.inspect',{projectId,assetId:sourceId})).result.asset,src)
      assert.deepEqual(errors,[])
      console.log('ALL VERIFIED',width)
      proof.push({width,locale:az?'az':'en',nativeFixture:sourceId,selectedBone:'head',rotatedParentDegrees:30,delta:[moved.x-head.x,moved.y-head.y],oneTransaction:true,undoExact:true,escapeNoWrite:true,ikDragNoWrite:true,ordinaryPaint:true,sourceUnchanged:true,...(!az?{staleRejected,panNoWrite,playbackNoWrite,protectedModeHidden}:{})})
    } finally { await page.close();await server.stop() }
  }
  await writeFile(join(output,'proof.json'),JSON.stringify(proof,null,2)+'\n')
  console.log('PASS native rig: canvas selection, rotated-parent drag, one undo, active IK abstention and paint, EN/AZ')
} finally { await browser.close() }
