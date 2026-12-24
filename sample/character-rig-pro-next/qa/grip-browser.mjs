import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
const dir=resolve('sample/character-rig-pro-next/grip'),out=resolve('sample/character-rig-pro-next/qa'),proof=JSON.parse(await readFile(join(dir,'crate-grip-proof.json'),'utf8')),src=await readFile(join(dir,'crate-grip.spriteforge'))
const {assetId}=proof,server=await testServer(),call=async(tool,args)=>{const r=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})})).json();assert.ok(r.ok,r.error?.message);return r}
let browser
try{
 const projectId=(await call('project.import_file',{data:src.toString('base64')})).result.id,go=(tool,args={})=>call(tool,{projectId,...args})
 const version=(await go('workspace.inspect')).version
 const pageError=[];browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1440,height:1040}});page.on('pageerror',e=>pageError.push(e.message))
 await page.goto(server.url+'/?project='+projectId+'&asset='+assetId);await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&!!a.s.p),assetId)
 await page.getByRole('button',{name:'Animation',exact:true}).click()
 const target=proof.records[0].frame;await page.locator('[data-do="frame:'+target+'"]').click();await page.waitForFunction(i=>import('/app.js').then(a=>a.s.frame===i),target)
 const base=(await go('render.preview',{assetId,frame:target})).result.data
 const rig=page.locator('#dock [data-do=rigMenu]');await rig.click();await page.locator('#popover [data-do=skeletonOverlay]').click()
 assert.ok(await page.locator('#skeleton-overlay').isVisible())
 await rig.click();await page.screenshot({path:join(out,'grip-rig-browser.png')})
 await page.locator('#popover [data-do=ikTarget]').click()
 const dialog=page.getByRole('dialog'),input=n=>dialog.locator('[name="'+n+'"]')
 await input('chainId').selectOption(proof.holderChain);assert.equal(await input('space').inputValue(),'canvas');assert.equal(Number(await input('x').inputValue()),proof.records[0].target[0]);assert.equal(Number(await input('y').inputValue()),proof.records[0].target[1])
 await input('y').fill(String(proof.records[0].target[1]-1))
 const wait=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='skeleton.target')
 await dialog.getByRole('button',{name:'Save',exact:true}).click();const r=await(await wait).json();assert.ok(r.ok,r.error?.message);await dialog.waitFor({state:'hidden'})
 const pose=(await go('skeleton.inspect_pose',{assetId,index:target})).result;assert.ok(pose.contacts.every(c=>c.error<1e-8));assert.notEqual((await go('render.preview',{assetId,frame:target})).result.data,base)
 await page.screenshot({path:join(out,'grip-rig-edited-browser.png')})
 const undo=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='history.undo');await page.locator('[data-do=undo]').click();assert.ok((await(await undo).json()).ok)
 assert.equal((await go('render.preview',{assetId,frame:target})).result.data,base);assert.equal((await go('workspace.inspect')).version,version+2);assert.deepEqual(pageError,[])
 await writeFile(join(out,'grip-browser-proof.json'),JSON.stringify({nativeCanvas:[32,32],actualExistingGripAsset:true,frame:target,userVisibleRigMenu:true,actualIKTargetEdited:true,bothContactsPreserved:true,undoExact:true,noErrors:true},null,2))
 console.log('PASS actual native grip editor IK change and undo')
}finally{await browser?.close();await server.stop()}
