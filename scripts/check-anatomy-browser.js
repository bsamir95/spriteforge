import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const file='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const chicken='sample/blank-asset-benchmark/chicken/chicken.spriteforge'
const [humanBytes,animalBytes]=await Promise.all([readFile(file),readFile(chicken)])
const humanId='ce1e5896-612',animalId='3d9b32f4-9de'
const out=process.argv[2]??'output/animation-anatomy-pro/browser'
await mkdir(out,{recursive:true})
assert.ok(process.env.SPRITEFORGE_TEST_PYTHON)
process.env.SPRITEFORGE_PYTHON_ANALYSIS='1';process.env.SPRITEFORGE_PYTHON_EXECUTABLE=process.env.SPRITEFORGE_TEST_PYTHON
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH,args:['--no-sandbox']})
const proof=[]
try{
 for(const width of [1440,390]){
  const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000)
  try{
   const call=async(tool,args)=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
   const pid=(await call('project.import_file',{data:humanBytes.toString('base64')})).result.id
   const animalPid=(await call('project.import_file',{data:animalBytes.toString('base64')})).result.id
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   const go=async(project,id)=>{await page.goto(server.url+'/?project='+project+'&asset='+id);await page.waitForFunction(async ([p,a])=>{const s=await import('/app.js');return s.s.projectId===p&&s.asset()?.id===a},[project,id])}
   const dialog=page.getByRole('dialog')
   const open=async()=>{await page.keyboard.press('Control+k');await dialog.locator('[name=query]').fill(az?'AI idarəetmə mərkəzi':'AI Control Center');await dialog.getByRole('button',{name:az?'AI idarəetmə mərkəzi':'AI Control Center',exact:true}).click();await dialog.getByRole('button',{name:az?'Python analizi (istəyə bağlı)':'Python analysis (optional)',exact:true}).click()}
   const run=async(mode)=>{
    await dialog.locator('[name=mode]').selectOption(mode)
    const response=page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool==='python_analysis.review')
    await dialog.getByRole('button',{name:az?'Kadrları analiz et':'Analyze frames'}).click()
    const recv=await response, r=await recv.json();assert.ok(r.ok,r.error?.message)
    await dialog.locator('#python-analysis-result strong').waitFor()
    return {r:r.result,args:recv.request().postDataJSON().args}
   }
   await go(pid,humanId);const before=(await call('workspace.inspect',{projectId:pid})).version;await open()
   await dialog.locator('[name=analysisClip]').selectOption('idle')
   const motion=await run('motion')
   assert.deepEqual(motion.args.frames,[0,9,10,11,12]);assert.equal(motion.args.options.loop,true)
   assert.deepEqual(motion.r.analysis.sources.map(x=>x.index),[0,9,10,11,12])
   await dialog.locator('[name=count]').fill('3')
   const partial=await run('motion');assert.equal(partial.args.options.loop,false);assert.equal(partial.r.analysis.report.boundary,null)
   await dialog.locator('[name=analysisClip]').selectOption('run')
   await dialog.locator('[name=mode]').selectOption('motion')
   await dialog.locator('[name=motionPhases]').fill('contact compression push-off suspension contact compression push-off suspension')
   const phase=await run('motion');assert.equal(phase.r.analysis.report.boundary.phaseComparison.status,'measured');assert.equal(phase.r.analysis.report.boundary.phaseComparison.samples.length,1);assert.equal(phase.r.analysis.report.boundary.outlierCandidate,false)
   const anatomy=await run('anatomy');assert.equal(anatomy.r.analysis.report.scope,'skeletal-pixel')
   assert.deepEqual(anatomy.r.analysis.sources.map(x=>x.index),[13,14,15,16,17,18,19,20])
   assert.ok(anatomy.r.analysis.report.frames.every(f=>f.bones.length===16&&f.parts.length>0))
   await dialog.getByText(az?'Yoxlama koordinatları və sayları':'Review locations and counts',{exact:true}).click()
   await dialog.screenshot({path:join(out,'human-'+width+'.png')})
   await dialog.getByRole('button',{name:az?'Bağla':'Close',exact:true}).click()
   assert.equal((await call('workspace.inspect',{projectId:pid})).version,before)
   await go(animalPid,animalId);const beforeAnimal=(await call('workspace.inspect',{projectId:animalPid})).version;await open()
   await dialog.locator('[name=mode]').selectOption('anatomy')
   await dialog.locator('[name=analysisClip]').selectOption('walk')
   await dialog.locator('[name=anatomyPart1]').check()
   const animal=await run('anatomy');assert.equal(animal.r.analysis.report.scope,'declared-pixel-parts')
   assert.ok(animal.r.analysis.report.frames.every(f=>f.bones.length===0&&f.parts.length===1&&f.contacts.length===0))
   await dialog.getByText(az?'Yoxlama koordinatları və sayları':'Review locations and counts',{exact:true}).click()
   await dialog.screenshot({path:join(out,'chicken-'+width+'.png')})
   const box=await dialog.boundingBox();assert.ok(box.width<=width&&box.x>=0)
   assert.equal((await call('workspace.inspect',{projectId:animalPid})).version,beforeAnimal)
   assert.deepEqual(errors,[])
   proof.push({width,locale:az?'az':'en',idleOrder:motion.args.frames,partialLoop:false,phaseMatched:true,anatomyFrames:anatomy.r.analysis.sources.length,animalScope:animal.r.analysis.report.scope,noWrites:true})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log('PASS actual native clip and anatomy UI desktop/mobile; no source writes')
}finally{await browser.close()}
