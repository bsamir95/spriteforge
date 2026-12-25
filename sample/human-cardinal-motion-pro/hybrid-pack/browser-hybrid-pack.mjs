// Human native artist cels: full explicit same-rig mapping through the UI.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
import {decode} from '../../../core/raster.js'
const input=process.argv[2]??'output/human-hybrid/input/human-right/editable.spriteforge',out=process.argv[3]??'output/human-cardinal-hybrid-browser'
const bytes=await readFile(input),hash=x=>createHash('sha256').update(x).digest('hex');await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/tmp/chromium',args:['--no-sandbox']})
const proof=[]
try{for(const width of [1440,390]){
 const az=width===390,server=await testServer(),page=await browser.newPage({viewport:{width,height:az?844:1000},hasTouch:az})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(60000)
 try{
  const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
  const pid=(await call('project.import_file',{data:bytes.toString('base64')})).id
  const api=(tool,args={})=>call(tool,{projectId:pid,...args})
  const d='77ebc419-f80',get=async assetId=>(await api('asset.inspect',{assetId})).asset
  const donor=await get(d),target=(await api('asset.duplicate',{assetId:d,name:'Editable hybrid motion receiver'})).assetId
  await api('timeline.selection',{assetId:target,operation:'delete',indices:donor.frames.slice(1).map((_,i)=>i+1)})
  const before=await get(target)
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await page.goto(server.url+'/?project='+pid+'&asset='+target)
  await page.waitForFunction(async([p,id])=>{const a=await import('/app.js');return a.s.projectId===p&&a.asset()?.id===id&&!!a.layer()},[pid,target])
  await page.locator('[data-do=animation]').first().click();await page.locator('#dock [data-do=rigMenu]').click();await page.locator('[data-do=motionPack]').last().click()
  const modal=page.getByRole('dialog');await modal.waitFor();await modal.locator('[name=sourceAssetId]').selectOption(d)
  const tags=['floor-pickup','fish-cast','fish-wait','fish-reel']
  for(const tag of tags)await modal.locator('[data-pack-tags] input[value="'+tag+'"]').check()
  await modal.locator('[name=packArtOn]').check()
  assert.ok(await modal.locator('[name=packArtOrder]').isDisabled())
  await modal.locator('[data-pack-preview]').click();assert.notEqual(await modal.locator('#err').textContent(),'');assert.ok(await modal.locator('.primary').isDisabled())
  await modal.locator('[data-pack-art-match]').click()
  assert.equal(await modal.locator('[data-pack-art-pair]').count(),donor.layers.length)
  assert.equal(await modal.locator('[data-pack-art-details]').getAttribute('open'),null)
  await modal.locator('[name=packArtOrder]').check()
  await modal.screenshot({path:join(out,'mapping-'+width+'.png')})
  const response=tool=>page.waitForResponse(x=>x.url().endsWith('/api/call')&&x.request().postDataJSON().tool===tool)
  const result=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r.result}
  let pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();let pre=await result(pending)
  assert.ok(pre.artwork&&pre.donorArtworkTransferred);assert.deepEqual(pre.rows.map(r=>r.tag),tags)
  assert.equal((await get(target)).frames.length,1)
  await modal.locator('.primary').evaluate(el=>new Promise((res,rej)=>{const end=Date.now()+30000;const tick=()=>!el.disabled?res():Date.now()>end?rej(Error('preview never enabled')):setTimeout(tick,100);tick()}))
  await modal.screenshot({path:join(out,'preview-'+width+'.png')})
  await modal.locator('[name=packArtOrder]').uncheck();assert.ok(await modal.locator('.primary').isDisabled())
  await modal.locator('[name=packArtOrder]').check()
  pending=response('timeline.preview_motion_pack');await modal.locator('[data-pack-preview]').click();pre=await result(pending)
  await modal.locator('.primary').evaluate(el=>new Promise((res,rej)=>{const end=Date.now()+30000;const tick=()=>!el.disabled?res():Date.now()>end?rej(Error('preview never enabled')):setTimeout(tick,100);tick()}))
  pending=response('timeline.apply_motion_pack');await modal.locator('.primary').click();const applied=await result(pending);await modal.waitFor({state:'hidden'})
  const actual=await get(target);assert.deepEqual(actual.frames[0],before.frames[0]);assert.deepEqual(actual.layers,before.layers);assert.deepEqual(actual.skeleton,before.skeleton);assert.deepEqual(await get(d),donor)
  let equalFrames=0
  for(const row of applied.rows){for(const f of row.frames){
    const [a,b]=await Promise.all([api('render.preview',{assetId:target,frame:f.index}),api('render.preview',{assetId:d,frame:f.sourceIndex})])
    const aa=decode(Buffer.from(a.data,'base64')).data,bb=decode(Buffer.from(b.data,'base64')).data
    assert.equal(hash(aa),f.rgbaSha256);assert.deepEqual(aa,bb);equalFrames++
  }}
  assert.deepEqual(errors,[])
  proof.push({width,locale:az?'az':'en',mapped:donor.layers.length,sourceExact:true,oldNeutralExact:true,equalFrames,tags:applied.rows.map(r=>({tag:r.tag,frames:r.frames.length,warnings:r.warnings}))})
  console.log('PASS',width,equalFrames,'native equal hybrid motion frames; explicit full mapping and stale guard')
 }finally{await page.close();await server.stop()}
}
await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
}finally{await browser.close()}
