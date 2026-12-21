import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { bitmap, blit, decode, get, hex, png, region, resize } from '../core/raster.js'
import { studio } from '../sdk.js'

const credit='https://pixor.art/library/village/well/'
const input=process.argv[2]
assert.ok(input,'Supply Pixor well-selout-64.png')
const out=resolve(process.argv[3]||'output/well-proof')
mkdirSync(out,{recursive:true})
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
const read=data=>decode(Buffer.from(data,'base64'))
const sheet=decode(readFileSync(input))
assert.deepEqual([sheet.w,sheet.h],[1024,512])
const sdk=studio({database:':memory:'})
const frames=[region(sheet,0,0,64,64),region(sheet,0,64,64,64)]
const testNames=['Front | reviewed water','Angled | reviewed water']
const water=['#1f235f','#2a5fa8']
const wood=['#33100e','#160003','#2e060a','#603025','#9c6a3c','#80583d','#3f1c0f']
const isWater=(frame,x,y)=>y>=38&&y<=48&&get(frame,x,y)[3]&&water.includes(hex(get(frame,x,y)))
const checked=[]
const proofIds=[]
let projectFile
const checkedMask=(frame,mask)=>{
  let correct=0, spill=0, missed=0
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const expected=!!isWater(frame,x,y), actual=!!get(mask,x,y)[3]
    if(expected&&actual)correct++
    else if(actual)spill++
    else if(expected)missed++
  }
  return {correct,spill,missed}
}
const standalone='Pixor well | region holdout'
try {
  const {id:projectId}=(await sdk.call('project.create',{name:standalone})).result
  const call=(tool,args)=>sdk.call(tool,{projectId,...args})
  for(const [i,image] of frames.entries()){
    const data=png(image).toString('base64')
    save(i===0?'Pixor-Well-Front.png':'Pixor-Well-Angled.png',data)
    const {asset:a}=(await call('image.import',{name:testNames[i],png:data,license:'CC0-1.0',provenance:credit})).result
    const args={assetId:a.id,layerId:a.layers[0].id}
    const scan=await call('material_regions.preview',args)
    const waterRegions=scan.result.regions.filter(r=>r.colorFamily==='blue'&&r.bounds.y>=38&&r.bounds.y+r.bounds.h<=49)
    assert.equal(waterRegions.length,2,'the crank divides the water into two visible regions')
    proofIds.push({id:a.id,regions:waterRegions.map(r=>r.id)})
    const shadowStone=scan.result.regions.find(r=>r.colorFamily==='mid-neutral'&&r.bounds.y>=47)
    const nearPost=scan.result.regions.find(r=>r.colorFamily==='muted-red'&&r.bounds.y>=22)
    assert.ok(shadowStone&&nearPost)
    const choose=(s,r,combine)=>call('material_regions.select',{...args,regionId:r.id,combine,
      expectedVersion:s.version,fingerprint:s.result.fingerprint})
    const review=()=>call('material_regions.preview',args)
    const selection=async()=>read((await call('render.preview',{assetId:a.id,selection:true})).result.data)
    await choose(scan,shadowStone,'replace')
    const stone=await selection()
    let stoneSpill=0
    for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
      if(get(stone,x,y)[3]&&(isWater(image,x,y)||wood.includes(hex(get(image,x,y)))))stoneSpill++
    }
    assert.equal(stoneSpill,0)
    await choose(await review(),nearPost,'replace')
    const post=await selection()
    let woodSpill=0
    for(let y=0;y<64;y++)for(let x=0;x<64;x++) {
      if(get(post,x,y)[3]&&!wood.includes(hex(get(image,x,y))))woodSpill++
    }
    assert.equal(woodSpill,0)
    await choose(await review(),waterRegions[0],'replace')
    await choose(await review(),waterRegions[1],'add')
    const mask=await selection(), metrics=checkedMask(image,mask)
    assert.equal(metrics.spill,0); assert.ok(metrics.correct>=65 && metrics.missed<=5,JSON.stringify(metrics))
    const current=(await call('render.preview',{assetId:a.id})).result.data
    assert.equal(current,data,'region selection must not alter source PNG')
    checked.push({name:testNames[i],water:metrics,stoneSubset:shadowStone.pixels,stoneSpill,
      woodSubset:nearPost.pixels,woodSpill,unassigned:scan.result.omittedPixels,visible:scan.result.visiblePixels})
    const overlay=(mask,ink)=>{
      const render={...image,data:Buffer.from(image.data)}
      for(let p=0;p<render.data.length;p+=4){
        if(mask.data[p+3])for(let j=0;j<3;j++)render.data[p+j]=Math.round(image.data[p+j]*.3+ink[j]*.7)
        else for(let j=0;j<3;j++)render.data[p+j]=Math.round(image.data[p+j]*.57)
      }
      return render
    }
    const comparison=bitmap(4*64+3*6,64)
    ;[image,overlay(stone,[237,186,95]),overlay(post,[255,140,139]),overlay(mask,[74,235,212])]
      .forEach((card,j)=>blit(comparison,card,j*70,0))
    save(i===0?'SpriteForge-Su-Quyusu.png':'SpriteForge-Su-Quyusu-Bucaq.png',
      png(resize(comparison,comparison.w*3,192)))
    await call('selection.create_mask',{assetId:a.id,mode:'clear'})
  }
  projectFile=(await call('project.export_file')).result.data
  save('Pixor-Well-Selections.spriteforge',projectFile)
} finally {sdk.close()}

if(process.argv.includes('--browser')){
  const temp=mkdtempSync(join(out,'well-runtime-')),database=join(temp,'run.sqlite')
  const server=await testServer(database),client=new Client({name:'well-selection-proof',version:'1'})
  let browser
  try {
    browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
    const page=await browser.newPage({viewport:{width:1280,height:900}})
    page.setDefaultTimeout(20000)
    const url=server.url+'/api/call'
    const response=tool=>page.waitForResponse(r=>r.url()===url&&r.request().postDataJSON()?.tool===tool)
    const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
    await page.goto(server.url)
    await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
    const importPanel=page.getByRole('dialog')
    await button('Open editable project',importPanel).click()
    await importPanel.getByLabel('Spriteforge project file').setInputFiles(join(out,'Pixor-Well-Selections.spriteforge'))
    const loading=response('project.import_file')
    await button('Open project',importPanel).click()
    const loaded=await(await loading).json()
    assert.ok(loaded.ok,loaded.error?.message)
    await importPanel.waitFor({state:'hidden'})
    const projectId=loaded.result.id, assetId=proofIds[0].id
    const api=async(tool,args={})=>{
      const r=await(await page.request.post(url,{data:{tool,args:{projectId,...args}}})).json()
      assert.ok(r.ok,r.error?.message)
      return r.result
    }
    await page.locator('#assets').getByText(testNames[0],{exact:true}).click()
    const panel=page.getByRole('dialog',{name:'Suggest material areas'})
    await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
      env:{...process.env,SPRITEFORGE_DB:database}}))
    for(const [ix,regionId] of proofIds[0].regions.entries()){
      await button('Layer actions').click()
      await button('Suggest material areas').click()
      if(ix===1) await panel.getByLabel('Selection update',{exact:true}).selectOption('add')
      const scanning=response('material_regions.preview')
      await button('Find areas',panel).click()
      assert.ok((await(await scanning).json()).ok)
      const choosing=response('material_regions.preview')
      await panel.getByLabel('Proposed area',{exact:true}).selectOption(regionId)
      const chosen=await(await choosing).json()
      assert.ok(chosen.ok,chosen.error?.message)
      if(ix===0){
        const {asset}=await api('asset.inspect',{assetId})
        const remote=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_regions.preview',
          args:{assetId,layerId:asset.layers[0].id,regionId}}})
        assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
        assert.equal(remote.content.find(b=>b.type==='image')?.data,chosen.result.data)
      }
      if(ix===1) await panel.screenshot({path:join(out,'SpriteForge-Quyu-UI.png')})
      const selecting=response('material_regions.select')
      await button('Use as canvas selection',panel).click()
      const s=await(await selecting).json()
      assert.ok(s.ok,s.error?.message)
      await panel.waitFor({state:'hidden'})
    }
    const frontMask=read((await api('render.preview',{assetId,selection:true})).data)
    assert.deepEqual(checkedMask(frames[0],frontMask),checked[0].water)
    const {data}=await api('project.export_file')
    save('Pixor-Well-Selections.spriteforge',data)
    console.log('Browser additive selection equals SDK mask; compact MCP returned the identical part overlay.')
  } finally {
    await client.close();await browser?.close();await server.stop();rmSync(temp,{recursive:true,force:true})
  }
}
save('well-proof.json',Buffer.from(JSON.stringify(checked,null,2)))
console.log(checked)
