import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from './test-server.js'
const archive=await readFile('sample/character-anatomy-walk-pro/motion/worker-motion.spriteforge')
const out=process.argv[2]??'output/body-roles-browser';await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(), page=await browser.newPage({viewport:{width,height:width===390?844:1000},hasTouch:width===390})
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  try{
   const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
   const projectId=(await call('project.import_file',{data:archive.toString('base64')})).id,api=(tool,args={})=>call(tool,{projectId,...args})
   const source=(await api('asset.duplicate',{assetId:'7c735f60-dad',name:'Independent rig'})).assetId
   const rename=(tool,params)=>api(tool,{assetId:source,...params})
   const aliases={'near-hand':'near-grip','far-hand':'far-grip','near-foot':'near-plant','far-foot':'far-plant'}
   for(const [chainId,newChainId] of Object.entries(aliases))await rename('skeleton.rename_chain',{chainId,newChainId})
   const open=async assetId=>{
    await page.goto(server.url+'/?project='+projectId+'&asset='+assetId)
    await page.locator('#project').waitFor();await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[projectId,assetId])
    if(!await page.locator('[data-do=properties]').isVisible())await page.locator('[data-do=toggleright]').click()
    await page.locator('[data-do=properties]').click();await page.locator('[data-do=numericBody]').click()
    return page.getByRole('dialog')
   }
   if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   const modal=await open(source)
   assert.equal(await modal.locator('[name=head]').count(),0,'aliases resolved without manual map')
   const nativeBefore=(await api('render.preview',{assetId:source,frame:0})).data
   await modal.locator('[name=scaleX]').fill('0.96');await modal.locator('[name=scaleY]').fill('0.94')
   const apply=async()=>{
    const pending=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON().tool==='skeleton.retarget_dimensions')
    await modal.locator('.primary').click();return (await pending).json()
   }
   assert.ok((await apply()).ok);await modal.waitFor({state:'hidden'})
   assert.equal((await api('render.preview',{assetId:source,frame:0})).data,nativeBefore)
   // Rename actual semantic bone IDs as well, requiring explicit mapping.
   await rename('skeleton.rename_bone',{boneId:'head',newBoneId:'cranium'})
   await rename('skeleton.rename_bone',{boneId:'hips',newBoneId:'pelvis'})
   await open(source);await modal.locator('[name=head]').waitFor()
   const mapping={head:'cranium',hips:'pelvis',nearHand:'near-grip',farHand:'far-grip',nearFoot:'near-plant',farFoot:'far-plant'}
   assert.equal(await modal.locator('[name=head]').inputValue(),'')
   for(const [key,value] of Object.entries(mapping))await modal.locator('[name='+key+']').selectOption(value)
   await modal.locator('[name=scaleX]').fill('0.96');await modal.locator('[name=scaleY]').fill('0.94')
   await modal.screenshot({path:join(out,'mapping-'+width+'.png')})
   const response=await apply();assert.ok(response.ok,response.error?.message);await modal.waitFor({state:'hidden'})
   const variant=(await api('asset.inspect',{assetId:response.result.assetId})).asset
   assert.ok(variant.skeleton.bones.some(x=>x.id==='cranium'));assert.equal(variant.frames.length,26)
   assert.equal((await api('render.preview',{assetId:source,frame:0})).data,nativeBefore)
   assert.deepEqual(errors,[])
   proof.push({width,aliasesAuto:true,explicitMapping:true,sourceExact:true,frames:variant.frames.length})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(proof)
}finally{await browser.close()}
