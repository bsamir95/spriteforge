import assert from 'node:assert/strict'
import { mkdirSync,mkdtempSync,rmSync,writeFileSync,readFileSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { bitmap,blit,decode,get,png,region,resize } from '../core/raster.js'
import { studio } from '../sdk.js'
import { testServer } from './test-server.js'

const [input,shelfInput,outArg]=process.argv.slice(2)
assert.ok(input&&shelfInput,'Supply the cottage and potion shelf editable proof projects')
const out=resolve(outArg||'output/detail-contrast')
mkdirSync(out,{recursive:true})
const temp=mkdtempSync(join(out,'runtime-')),database=join(temp,'studio.sqlite')
const server=await testServer(database)
const client=new Client({name:'detail-contrast-proof',version:'1'})
let browser
const draw=data=>decode(Buffer.from(data,'base64'))
const save=(file,data)=>writeFileSync(join(out,file),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
try{
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(20000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const url=server.url+'/api/call'
  const response=tool=>page.waitForResponse(r=>r.url()===url&&r.request().postDataJSON()?.tool===tool)
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
  const opening=page.getByRole('dialog')
  await button('Open editable project',opening).click()
  await opening.getByLabel('Spriteforge project file').setInputFiles(input)
  const loading=response('project.import_file')
  await button('Open project',opening).click()
  const loaded=await(await loading).json()
  assert.ok(loaded.ok,loaded.error?.message)
  await opening.waitFor({state:'hidden'})
  const projectId=loaded.result.id
  const api=async(tool,args={})=>{
    const r=await(await page.request.post(url,{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const {assets}=(await api('workspace.inspect')).result
  const original=assets.find(x=>x.name==='03 Native cottage revision')
  const scene=assets.find(x=>x.name==='Cottage contact frame 2')
  assert.ok(original&&scene)
  await page.locator('#assets').getByText(original.name,{exact:true}).click()
  const glass=original.layers.find(x=>x.name.startsWith('Glass |'))
  await page.locator('[data-layer="'+glass.id+'"]').click()
  await page.locator('[data-do="tool:select"]').click()
  const canvas=page.locator('#canvas')
  await page.waitForFunction(()=>Boolean(document.querySelector('#canvas').dataset.ready))
  const bounds=await canvas.boundingBox()
  const point=(x,y)=>[bounds.x+(x+.5)*bounds.width/128,bounds.y+(y+.5)*bounds.height/128]
  const mask=response('selection.create_mask')
  await page.mouse.move(...point(91,73))
  await page.mouse.down()
  await page.mouse.move(...point(104,87),{steps:8})
  await page.mouse.up()
  const selected=await(await mask).json()
  assert.ok(selected.ok,selected.error?.message)
  await button('Layer actions').click()
  await button('Detail contrast').click()
  const modal=page.getByRole('dialog',{name:'Detail contrast'})
  const saveButton=button('Save as editable copy',modal)
  assert.equal(await saveButton.isEnabled(),false)
  await modal.getByLabel('Current color',{exact:true}).fill('#3f3e50')
  const candidate=async(to)=>{
    await modal.getByLabel('New color',{exact:true}).selectOption(to)
    const request=response('detail_contrast.preview')
    await button('Compare detail',modal).click()
    const r=await(await request).json()
    assert.ok(r.ok,r.error?.message)
    await modal.getByRole('img',{name:'After detail edit · 1×',exact:true}).waitFor()
    return r
  }
  const gentle=await candidate('#54586a')
  const chosen=await candidate('#698497')
  const {metrics}=chosen.result
  assert.equal(chosen.version,selected.version)
  assert.equal(gentle.result.metrics.weakAfter,metrics.weakAfter)
  assert.ok(gentle.result.metrics.medianAfter<metrics.medianAfter)
  assert.deepEqual([metrics.visiblePixels,metrics.weakBefore,metrics.weakAfter,metrics.worsened],[18,14,0,0])
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
    env:{...process.env,SPRITEFORGE_DB:database}}))
  const same=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'detail_contrast.preview',
    args:{assetId:original.id,layerId:glass.id,from:'#3f3e50',to:'#698497',threshold:24}}})
  assert.equal(same.isError??false,false,JSON.stringify(same.structuredContent?.error))
  assert.deepEqual(same.content.filter(x=>x.type==='image').map(x=>x.data),[chosen.result.before,chosen.result.after])
  assert.deepEqual(same.structuredContent.result.metrics,metrics)
  await modal.screenshot({path:join(out,'SpriteForge-Detal-Kontrasti-UI.png')})
  const committing=response('detail_contrast.apply')
  await saveButton.click()
  const committed=await(await committing).json()
  assert.ok(committed.ok,committed.error?.message)
  await modal.waitFor({state:'hidden'})
  const assetId=committed.result.assetId
  assert.equal((await api('export.asset',{assetId,format:'png'})).result.data,chosen.result.after)
  assert.equal((await api('render.preview',{assetId:original.id})).result.data,chosen.result.before)
  const before=draw(chosen.result.before),after=draw(chosen.result.after)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    assert.equal(get(before,x,y)[3],get(after,x,y)[3])
    if(x<91||x>104||y<73||y>87)assert.deepEqual(get(before,x,y),get(after,x,y))
  }
  const originalScene=(await api('scene.stage.preview',{assetId:scene.id})).result
  assert.ok(originalScene.scene.props.some(p=>p.assetId===original.id))
  const sceneCopy={...originalScene.scene,props:originalScene.scene.props.map(p=>p.assetId===original.id?{...p,assetId}:p)}
  const staged=await api('scene.stage.save',{scene:sceneCopy,name:'Cottage after local window contrast'})
  const afterScene=(await api('scene.stage.preview',{assetId:staged.result.assetId})).result
  const v0=draw(originalScene.data),v1=draw(afterScene.data)
  let scenePixels=0
  for(let i=0;i<v0.data.length;i+=4) if(v0.data.readUInt32BE(i)!==v1.data.readUInt32BE(i))scenePixels++
  assert.equal(scenePixels,18)
  const pair=bitmap(364,168)
  blit(pair,region(v0,40,25,176,168),0,0)
  blit(pair,region(v1,40,25,176,168),188,0)
  save('Kend-Evi-Pencere-Sahne-1x.png',png(pair))
  const enlarged=bitmap(728,438)
  blit(enlarged,resize(pair,728,336))
  for(const [i,pngData] of [chosen.result.detailBefore,chosen.result.detailAfter].entries()){
    const img=draw(pngData)
    blit(enlarged,resize(img,img.w*5,img.h*5),123+i*376,346)
  }
  save('Kend-Evi-Pencere-Muqayise.png',png(enlarged))
  save('Cottage-Detail-Godot.zip',(await api('scene.stage.export',{assetId:staged.result.assetId,target:'godot'})).result.data)
  save('Cottage-Detail.spriteforge',(await api('project.export_file')).result.data)
  save('window-before.png',chosen.result.before)
  save('window-after.png',chosen.result.after)
  // An independent real asset where a smaller weak-edge count is not a better edit.
  const sdk=studio({database:':memory:'})
  try{
    const {id:heldOut}=(await sdk.call('project.import_file',{data:readFileSync(shelfInput).toString('base64')})).result
    const run=(tool,args={})=>sdk.call(tool,{projectId:heldOut,...args})
    const other=(await run('workspace.inspect')).result.assets.find(x=>x.name.startsWith('03 SpriteForge'))
    const otherLayer=other.layers.find(x=>x.name.startsWith('Glass |'))
    await run('selection.create_mask',{assetId:other.id,mode:'rectangle',x:11,y:4,width:3,height:8})
    const contrast=await run('detail_contrast.preview',{assetId:other.id,layerId:otherLayer.id,from:'#518ed1',to:'#4466ab'})
    assert.deepEqual([contrast.result.metrics.weakBefore,contrast.result.metrics.weakAfter,contrast.result.metrics.worsened],[3,0,8])
    assert.equal((await run('render.preview',{assetId:other.id})).result.data,contrast.result.before)
    save('detail-proof.json',Buffer.from(JSON.stringify({house:metrics,scenePixels,shelfRejected:contrast.result.metrics},null,2)))
  } finally {sdk.close()}
  assert.deepEqual(errors,[])
  console.log('Cottage: 18 only, 14 low-contrast edges to zero, 0 worsened. Browser, SDK and MCP match. Shelf preview rejected: 8 weaker edges.')
} finally {
  await client.close();await browser?.close();await server.stop();rmSync(temp,{recursive:true,force:true})
}
