import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {testServer} from '../../../scripts/test-server.js'
const output=resolve(process.argv[2]??'sample/character-rig-pro-next/ui/evidence')
await mkdir(output,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'sf-rig-ui-')),browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
const report=[]
try {
 for(const [w,h,vw,language] of [[16,16,1440,'en'],[32,32,1440,'en'],[16,32,390,'az']]){
  const server=await testServer(join(temp,w+'x'+h+'.sqlite')),page=await browser.newPage({viewport:{width:vw,height:vw===390?844:1024},hasTouch:vw===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(15000)
  try{
   if(language==='az')await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
   const api=(tool,args={})=>page.evaluate(async([t,a])=>(await import('/app.js')).api(t,a),[tool,args])
   const t=k=>page.evaluate(async k=>(await import('/i18n.js')).t(k),k)
   const text=async(key,scope=page)=>scope.getByRole('button',{name:await t(key),exact:true})
   const dialog=page.getByRole('dialog')
   const input=name=>dialog.locator('[name="'+name+'"]')
   const observe=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
   const complete=async p=>{const res=await p,json=await res.json();assert.ok(json.ok,json.error?.message);await page.waitForFunction(v=>import('/app.js').then(a=>a.s.version===v),json.version);await dialog.waitFor({state:'hidden'});return json}
   const submit=async(tool,label='Save')=>{const p=observe(tool);await (await text(label,dialog)).click();return complete(p)}
   await page.locator('#tabs [data-do=new]').click();await (await text('New canvas')).click()
   await input('name').fill('Manual '+w+'x'+h+' rig');await input('width').fill(String(w));await input('height').fill(String(h));await input('category').fill('Characters')
   await submit('asset.create','Create')
   const assetId=await page.evaluate(()=>import('/app.js').then(a=>a.s.id))
   const read=async()=> (await api('asset.inspect',{assetId})).result.asset
   const blank=await read();assert.deepEqual([blank.width,blank.height],[w,h])
   // Use actual canvas pencil while project is still an unrigged blank.
   await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
   const canvas=page.locator('#canvas'),rect=await canvas.boundingBox()
   const stroke=observe('draw.stroke');await page.mouse.click(rect.x+(w/2+.5)*rect.width/w,rect.y+(h/2+.5)*rect.height/h);await complete(stroke)
   const native=await api('render.preview',{assetId});assert.ok(native.result.data)
   await (await text('Animation')).click()
   const rig=page.locator('#dock [data-do=rigMenu]');await rig.waitFor()
   const menu=async key=>{await rig.click();await page.locator('#popover [data-do="'+key+'"]').click();await dialog.waitFor()}
   const shown=async key=>{await rig.click();const exists=await page.locator('#popover [data-do="'+key+'"]').count();await page.keyboard.press('Escape');return !!exists}
   assert.equal(await shown('ikTarget'),false);assert.equal(await shown('addIkChain'),false)
   // Add root, elbow, tip using visible UI and non-zero child defaults.
   await menu('addBone');const rootDefault=[Number(await input('x').inputValue()),Number(await input('y').inputValue())]
   assert.deepEqual(rootDefault,(blank.anchor??[.5,1]).map((v,i)=>Math.round(v*[w,h][i])))
   // Accept the default ground anchor exactly, including y == canvas height.
   await submit('skeleton.add_bone','Add bone')
   const actualRoot=(await read()).skeleton.bones[0];assert.deepEqual(actualRoot.offset,rootDefault)
   assert.equal(await shown('addIkChain'),false)
   await menu('addBone');assert.equal(await input('parentId').inputValue(),'root')
   const childDefault=[Number(await input('x').inputValue()),Number(await input('y').inputValue())];assert.ok(Math.hypot(...childDefault)>0);assert.ok(childDefault[1]<0)
   const elbowDefault=rootDefault.map((v,i)=>v+childDefault[i]);assert.ok(elbowDefault[0]>=0&&elbowDefault[0]<w&&elbowDefault[1]>=0&&elbowDefault[1]<h)
   await input('boneId').fill('elbow');await submit('skeleton.add_bone','Add bone')
   assert.equal(await shown('addIkChain'),false)
   await menu('addBone');assert.equal(await input('parentId').inputValue(),'elbow')
   const handOffset=[Number(await input('x').inputValue()),Number(await input('y').inputValue())],handDefault=elbowDefault.map((v,i)=>v+handOffset[i])
   assert.ok(Math.hypot(...handOffset)>0);assert.ok(handDefault[0]>=0&&handDefault[0]<w&&handDefault[1]>=0&&handDefault[1]<h)
   await input('boneId').fill('hand');await submit('skeleton.add_bone','Add bone')
   const beforeBind=await read();assert.equal(beforeBind.skeleton.bones.length,3)
   const actual=(await api('skeleton.inspect_pose',{assetId,index:0})).result.joints;assert.deepEqual(actual.map(j=>[j.x,j.y]),[rootDefault,elbowDefault,handDefault])
   await menu('bindBone');assert.equal(await input('boneId').inputValue(),'hand');assert.deepEqual([Number(await input('x').inputValue()),Number(await input('y').inputValue())],handDefault)
   await input('boneId').selectOption('elbow');assert.deepEqual([Number(await input('x').inputValue()),Number(await input('y').inputValue())],elbowDefault)
   await submit('skeleton.bind_layer');assert.deepEqual((await read()).skeleton.bindings[0].pivot,elbowDefault)
   assert.equal((await api('render.preview',{assetId})).result.data,native.result.data)
   await menu('boneLimits');await input('boneId').selectOption('elbow');assert.equal(await input('disable').isChecked(),true)
   await input('disable').uncheck();await input('min').fill('-17.5');await input('max').fill('51.25');await submit('skeleton.rotation_limits')
   await menu('boneLimits');assert.equal(await input('boneId').inputValue(),'elbow');assert.equal(await input('disable').isChecked(),false);assert.deepEqual([Number(await input('min').inputValue()),Number(await input('max').inputValue())],[-17.5,51.25])
   await page.screenshot({path:join(output,'limits-'+w+'x'+h+'.png')})
   await input('boneId').selectOption('root');assert.equal(await input('disable').isChecked(),true);await input('boneId').selectOption('elbow');assert.equal(await input('disable').isChecked(),false);await (await text('Cancel',dialog)).click()
   await menu('addIkChain');assert.deepEqual(await input('chain').locator('option').allTextContents(),['root → elbow → hand'])
   await page.screenshot({path:join(output,'IK-choice-'+w+'x'+h+'.png')})
   await input('chainId').fill('hand-ik');await submit('skeleton.add_chain','Add IK chain')
   assert.equal(await shown('addIkChain'),false);assert.equal(await shown('ikTarget'),true)
   await menu('ikTarget');assert.equal(await input('chainId').inputValue(),'hand-ik')
   await input('enabled').check();await input('x').fill(String(handDefault[0]));await input('y').fill(String(handDefault[1]));await submit('skeleton.target')
   let pose=(await api('skeleton.inspect_pose',{assetId,index:0})).result
   assert.ok(pose.contacts[0].error<=.01)
   // Rename chain and bone through visible controls; selected references stay exact.
   await menu('renameChain');await input('newChainId').fill('hand-contact');await submit('skeleton.rename_chain')
   await menu('renameBone');await input('boneId').selectOption('elbow');await input('newBoneId').fill('forearm');await submit('skeleton.rename_bone')
   const renamed=await read();assert.equal(renamed.skeleton.bindings[0].boneId,'forearm');assert.equal(renamed.skeleton.chains[0].id,'hand-contact');assert.ok(renamed.frames[0].ikTargets['hand-contact'])
   const renamedPose=(await api('skeleton.inspect_pose',{assetId,index:0})).result;assert.ok(renamedPose.contacts[0].error<=.01);assert.deepEqual(renamedPose.joints.map(({x,y})=>[x,y]),pose.joints.map(({x,y})=>[x,y]))
   const undo=observe('history.undo');await page.locator('[data-do=undo]').click();await complete(undo);assert.equal((await read()).skeleton.bindings[0].boneId,'elbow')
   await rig.click();await page.locator('#popover [data-do=skeletonOverlay]').click();assert.equal(await page.locator('#skeleton-overlay').isVisible(),true)
   await page.screenshot({path:join(output,'rig-'+w+'x'+h+'.png')})
   let linkedRename=null
   if(w===16&&h===16){
    const mutate=(tool,args,open=false)=>page.evaluate(async([t,a,o])=>(await import('/app.js')).change(t,a,o),[tool,args,open])
    const directions=['down','up','right','left'],views={down:{kind:'asset',assetId}}
    for(const dir of directions.slice(1)){const duplicate=await mutate('asset.duplicate',{assetId,name:'Linked '+dir});views[dir]={kind:'asset',assetId:duplicate.assetId}}
    const linked=await mutate('character.create_direction_set',{name:'Linked rename UI test',views},true)
    const ids=Object.values(linked.directionSet.members),before=(await api('workspace.inspect')).version
    await menu('renameBone');await input('boneId').selectOption('elbow');await input('newBoneId').fill('linked-elbow')
    assert.equal(await input('linkedSet').isChecked(),false)
    await (await text('Save',dialog)).click()
    await dialog.locator('#err').filter({hasText:await t('Rename the complete linked direction set explicitly')}).waitFor()
    assert.equal((await api('workspace.inspect')).version,before)
    await page.screenshot({path:join(output,'linked-rename-confirmation.png')})
    await input('linkedSet').check();await submit('skeleton.rename_bone')
    for(const id of ids){const a=(await api('asset.inspect',{assetId:id})).result.asset;assert.ok(a.skeleton.bones.some(b=>b.id==='linked-elbow'));assert.equal(a.skeleton.bindings[0].boneId,'linked-elbow')}
    assert.ok((await read()).skeleton.bones.some(b=>b.id==='elbow'))
    const u=observe('history.undo');await page.locator('[data-do=undo]').click();await complete(u)
    for(const id of ids){const a=(await api('asset.inspect',{assetId:id})).result.asset;assert.ok(a.skeleton.bones.some(b=>b.id==='elbow'))}
    linkedRename=true
   }
   assert.deepEqual(errors,[])
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)
   assert.equal(overflow,false)
   report.push({canvas:[w,h],viewport:vw,language,rootDefault,childDefault,elbowDefault,handOffset,handDefault,defaultGroundChildInside:true,manualBones:3,bindRestPivot:true,currentFractionalLimits:true,validChainChoices:true,ikTarget:true,renameUndo:true,linkedRename,overlay:true,overflow,pageErrors:errors})
   console.log(JSON.stringify(report.at(-1)))
  } finally{await page.close();await server.stop()}
 }
 await writeFile(join(output,'proof.json'),JSON.stringify(report,null,2))
} finally{await browser.close();await rm(temp,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
