import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const donor='ce1e5896-612', archive=await readFile('sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge')
const out=process.argv[2]??'output/skeleton-reuse-guard-browser';await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']}),proof=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),page=await browser.newPage({viewport:{width,height:width===390?844:1000},hasTouch:width===390});const errors=[];page.on('pageerror',e=>errors.push(e.message))
  try{
   const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
   const projectId=(await call('project.import_file',{data:archive.toString('base64')})).id,api=(tool,args={})=>call(tool,{projectId,...args})
   const png=(await api('render.preview',{assetId:donor,frame:0})).data,art=(await api('image.import',{name:'Native flat artwork',png,category:'Characters'})).assetId
   if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url+'/?project='+projectId+'&asset='+art)
   await page.locator('#project').waitFor();await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[projectId,art])
   await page.locator('[data-do=animation]').first().click();await page.locator('#dock [data-do=rigMenu]').click();await page.locator('[data-do=reuseSkeleton]').last().click()
   const modal=page.getByRole('dialog');await modal.waitFor();await modal.locator('[name=templateId]').selectOption(donor)
   await modal.locator('.primary').click();await modal.locator('#err').waitFor({state:'visible'});assert.ok((await modal.locator('#err').textContent()).trim())
   await modal.screenshot({path:join(out,'unbound-'+width+'.png')})
   await modal.locator('[name=rigOnly]').check();assert.ok(await modal.locator('[data-rig-tags]').isHidden())
   await modal.screenshot({path:join(out,'rig-only-'+width+'.png')})
   const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON().tool==='skeleton.reuse')
   await modal.locator('.primary').click();const response=await(await pending).json();assert.ok(response.ok,response.error?.message)
   await modal.waitFor({state:'hidden'});assert.deepEqual(response.result.reuse,{mode:'rig-only',boundLayers:0,usableBindings:0,copiedMotionFrames:0})
   const actual=(await api('asset.inspect',{assetId:response.result.assetId})).asset;assert.equal(actual.frames.length,1);assert.ok(!actual.clips?.length);assert.equal(actual.skeleton.bindings.length,0)
   assert.equal((await api('render.preview',{assetId:actual.id,frame:0})).data,png)
   assert.deepEqual(errors,[]);proof.push({width,unboundBlocked:true,explicitRigOnly:true,sourceRgbaExact:true,frames:1,bindings:0,motionClips:0});console.log('PASS',width)
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
