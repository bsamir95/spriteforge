import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap, color, png, set } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'

const sourcePath=process.argv[2]
assert.ok(sourcePath,'Supply the existing Potion Shelf project')
const out=resolve(process.argv[3]||'output/material-examples')
const wellFolder=process.argv[4]
mkdirSync(out,{recursive:true})
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
const temp=mkdtempSync(join(out,'example-runtime-')),database=join(temp,'learn.sqlite')
const sdk=studio({database:':memory:'})
const seeds=[
  {name:'Reviewed wood | plank',material:'wood',ink:'#4c3018',shine:'#563b27',w:12,h:8},
  {name:'Reviewed wood | peg',material:'wood',ink:'#3d2817',shine:'#5b3a22',w:8,h:10},
  {name:'Reviewed glass | vial',material:'glass',ink:'#2c5392',shine:'#4874ae',w:5,h:9},
  {name:'Reviewed glass | beaker',material:'glass',ink:'#30588e',shine:'#3d6daa',w:7,h:8},
]
function image(seed){
  const art=bitmap(24,24)
  for(let y=4;y<4+seed.h;y++) for(let x=4;x<4+seed.w;x++) {
    if(seed.material==='glass'&&y===4&&(x===4||x===3+seed.w))continue
    set(art,x,y,color(x===4&&y<7 ? seed.shine : seed.ink))
  }
  return png(art).toString('base64')
}
let server,browser
const client=new Client({name:'material-examples-proof',version:'1'})
try {
  const {id}= (await sdk.call('project.import_file',{data:readFileSync(sourcePath).toString('base64')})).result
  const call=(tool,args)=>sdk.call(tool,{projectId:id,...args})
  const original=(await call('workspace.inspect')).result.assets.find(a=>a.name.startsWith('00 Original'))
  assert.ok(original)
  const training=[]
  for(const [n,seed] of seeds.entries()){
    const {asset}= (await call('image.import',{name:seed.name,png:image(seed)})).result
    const mask=await call('selection.create_mask',{assetId:asset.id,mode:'alpha'})
    if(n<3)await call('material_samples.add',{assetId:asset.id,layerId:asset.layers[0].id,material:seed.material,
      expectedVersion:mask.version,confirmed:true})
    training.push(asset)
  }
  save('setup.spriteforge',(await call('project.export_file')).result.data)
  server=await testServer(database)
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(20000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const url=server.url+'/api/call'
  const pending=tool=>page.waitForResponse(r=>r.url()===url&&r.request().postDataJSON()?.tool===tool)
  const btn=(name,root=page)=>root.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
  const importPanel=page.getByRole('dialog')
  await btn('Open editable project',importPanel).click()
  await importPanel.getByLabel('Spriteforge project file').setInputFiles(join(out,'setup.spriteforge'))
  const pendingImport=pending('project.import_file')
  await btn('Open project',importPanel).click()
  const imported=await(await pendingImport).json()
  assert.ok(imported.ok,imported.error?.message)
  await importPanel.waitFor({state:'hidden'})
  const projectId=imported.result.id
  const api=async(tool,args={})=>{
    const r=await(await page.request.post(url,{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const sourceArgs={assetId:original.id,layerId:original.layers[0].id,useExamples:true}
  const previewWithoutEnoughLabels=(await api('material_regions.preview',sourceArgs)).result
  assert.ok(previewWithoutEnoughLabels.regions.every(x=>x.material==='unknown'))
  await page.locator('#assets').getByText(training[3].name,{exact:true}).click()
  await btn('Layer actions').click()
  await btn('Material examples').click()
  const teach=page.getByRole('dialog',{name:'Material examples'})
  await teach.getByLabel('Reviewed material',{exact:true}).selectOption('glass')
  const saveSample=pending('material_samples.add')
  await btn('Save reviewed example',teach).click()
  assert.ok((await(await saveSample).json()).ok)
  await teach.getByText('Confirmed examples in project: 4',{exact:true}).waitFor()
  await btn('Close',teach).click()
  await page.locator('#assets').getByText(original.name,{exact:true}).click()
  await btn('Layer actions').click()
  await btn('Suggest material areas').click()
  const panel=page.getByRole('dialog',{name:'Suggest material areas'})
  await panel.getByLabel('Compare with reviewed examples').check()
  const scanning=pending('material_regions.preview')
  await btn('Find areas',panel).click()
  const scan=await(await scanning).json()
  assert.ok(scan.ok,scan.error?.message)
  const blue=scan.result.regions.find(x=>x.colorFamily==='blue'&&x.bounds.y===3)
  assert.equal(blue?.material,'glass',JSON.stringify(scan.result.regions))
  assert.equal(blue.evidence,'confirmed-examples')
  const outlier=scan.result.regions.find(x=>x.colorFamily==='violet'&&x.bounds.y===24)
  assert.equal(outlier?.material,'unknown')
  const choosing=pending('material_regions.preview')
  await panel.getByLabel('Proposed area',{exact:true}).selectOption(blue.id)
  const overlay=await(await choosing).json()
  assert.ok(overlay.ok)
  await panel.getByText(/Compared with: Reviewed glass/).waitFor()
  await panel.screenshot({path:join(out,'SpriteForge-Material-Numuneleri.png')})
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_regions.preview',args:{...sourceArgs,regionId:blue.id}}})
  assert.equal(mcp.isError??false,false,JSON.stringify(mcp.structuredContent?.error))
  assert.equal(mcp.content.find(c=>c.type==='image')?.data,overlay.result.data)
  assert.deepEqual(mcp.structuredContent.result.regions,overlay.result.regions)
  assert.equal((await api('workspace.inspect')).version,scan.version,'no preview revision')
  const accepted=pending('material_regions.select')
  await btn('Use as canvas selection',panel).click()
  assert.ok((await(await accepted).json()).ok)
  let waterControl
  if(wellFolder) {
    const well=async direction=>(await api('image.import',{name:'Pixor well '+direction,
      png:readFileSync(join(wellFolder,'Pixor-Well-'+direction+'.png')).toString('base64'),
      license:'CC0-1.0',provenance:'https://pixor.art/library/village/well/'})).result.asset
    const front=await well('Front'), angle=await well('Angled')
    const key=a=>({assetId:a.id,layerId:a.layers[0].id})
    const checkArea=async(a,id)=>(await api('material_regions.preview',{...key(a),useExamples:true})).result.regions.find(x=>x.id===id)
    const mistaken=await checkArea(angle,'region-2593')
    assert.equal(mistaken.material,'glass','record the honest false positive before the counterexample')
    const scanFront=await api('material_regions.preview',{...key(front),useExamples:true})
    const selectedWater=await api('material_regions.select',{...key(front),useExamples:true,regionId:'region-2592',
      expectedVersion:scanFront.version,fingerprint:scanFront.result.fingerprint})
    const added=await api('material_samples.add',{...key(front),material:'other',confirmed:true,expectedVersion:selectedWater.version})
    assert.equal(added.result.example.material,'other')
    const corrected=await checkArea(angle,'region-2593')
    const blueAfter=await checkArea(original,blue.id)
    assert.equal(corrected.material,'unknown','counterexample should block the glass hint on the other well view')
    assert.equal(blueAfter.material,'glass','wooden surroundings should keep the shelf glass match')
    waterControl={baseline:mistaken.material,afterCounterexample:corrected.material,shelfAfterCounterexample:blueAfter.material}
  }
  const exported=(await api('project.export_file')).result.data
  save('SpriteForge-Material-Numuneleri.spriteforge',exported)
  save('proof.json',Buffer.from(JSON.stringify({training:seeds.map(({name,material})=>({name,material})),waterControl,
    matches:scan.result.regions.map(({id,material,evidence,colorFamily,samples})=>({id,material,evidence,colorFamily,samples}))},null,2)))
  assert.deepEqual(errors,[])
  console.log('Four explicit examples, browser + compact MCP identical. The original blue flask received a glass hint, the violet flask stayed unknown, and preview did not write.', waterControl??'')
} finally {
  sdk.close()
  await client.close()
  await browser?.close()
  await server?.stop()
  rmSync(temp,{recursive:true,force:true})
}
