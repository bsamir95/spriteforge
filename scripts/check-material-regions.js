import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { bitmap, blit, decode, get, hex, png, resize } from '../core/raster.js'
import { flaskAnchors } from './reference-potion-shelf.js'

const input=process.argv[2]
assert.ok(input,'Supply the approved potion-shelf .spriteforge project')
const out=resolve(process.argv[3]||'output/material-regions')
mkdirSync(out,{recursive:true})
const temp=mkdtempSync(join(out,'runtime-')), database=join(temp,'browser.sqlite')
const server=await testServer(database)
const client=new Client({name:'material-region-proof',version:'1'})
let browser
const read=data=>decode(Buffer.from(data,'base64'))
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  page.setDefaultTimeout(20000)
  const failures=[]
  page.on('pageerror',e=>failures.push(e.message))
  const url=server.url+'/api/call'
  const response=tool=>page.waitForResponse(r=>r.url()===url&&r.request().postDataJSON()?.tool===tool)
  const btn=(name,root=page)=>root.getByRole('button',{name,exact:true})
  await page.goto(server.url)
  await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
  const importModal=page.getByRole('dialog')
  await btn('Open editable project',importModal).click()
  await importModal.getByLabel('Spriteforge project file').setInputFiles(input)
  const opening=response('project.import_file')
  await btn('Open project',importModal).click()
  const opened=await (await opening).json()
  assert.ok(opened.ok,opened.error?.message)
  await importModal.waitFor({state:'hidden'})
  const projectId=opened.result.id
  const api=async(tool,args={})=>{
    const r=await (await page.request.post(url,{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,r.error?.message)
    return r
  }
  const {assets}=(await api('workspace.inspect')).result
  const golden=assets.find(a=>a.name.startsWith('03 SpriteForge redraw'))
  const source=assets.find(a=>a.name.startsWith('00 Original'))
  assert.ok(golden&&source)
  const approved=(await api('render.preview',{assetId:golden.id})).result.data
  const draft=(await api('asset.duplicate',{assetId:source.id,name:'Region proof | untouched reference copy'})).result.asset
  const layerId=draft.layers[0].id
  const args={assetId:draft.id,layerId,mode:'auto'}
  await page.reload()
  await page.locator('#assets').getByText(draft.name,{exact:true}).click()
  await btn('Layer actions').click()
  await btn('Suggest material areas').click()
  const modal=page.getByRole('dialog',{name:'Suggest material areas'})
  const use=btn('Use as canvas selection',modal)
  assert.equal(await use.isEnabled(),false)
  const scanning=response('material_regions.preview')
  await btn('Find areas',modal).click()
  const scan=await (await scanning).json()
  assert.ok(scan.ok,scan.error?.message)
  await modal.getByRole('img',{name:'Proposed areas overlay'}).waitFor()
  const regions=scan.result.regions
  assert.ok(regions.every(r=>r.material==='unknown'))
  // Anchors authored during the earlier shelf art exercise, before this heuristic existed.
  const hits=flaskAnchors.map(([x,y,type])=>regions.find(r=>r.colorFamily===(type==='amber'?'yellow':type)&&
    x>=r.bounds.x&&x<r.bounds.x+r.bounds.w&&y>=r.bounds.y&&y<r.bounds.y+r.bounds.h))
  assert.equal(hits.filter(Boolean).length,11)
  assert.equal(new Set(hits.map(r=>r.id)).size,11)
  const blue=hits[1]
  const choosing=response('material_regions.preview')
  await modal.getByLabel('Proposed area',{exact:true}).selectOption(blue.id)
  const one=await (await choosing).json()
  assert.ok(one.ok,one.error?.message)
  await modal.getByRole('img',{name:'Chosen area overlay'}).waitFor()
  assert.equal((await api('workspace.inspect')).version,scan.version)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
    env:{...process.env,SPRITEFORGE_DB:database}}))
  const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_regions.preview',
    args:{...args,regionId:blue.id}}})
  assert.equal(mcp.isError??false,false,JSON.stringify(mcp.structuredContent?.error))
  assert.equal(mcp.content.find(c=>c.type==='image')?.data,one.result.data)
  await modal.screenshot({path:join(out,'SpriteForge-Sahe-Teklifi.png')})
  const selecting=response('material_regions.select')
  await use.click()
  const selected=await (await selecting).json()
  assert.ok(selected.ok,selected.error?.message)
  await modal.waitFor({state:'hidden'})
  assert.equal(selected.version,scan.version+1)
  const before=(await api('render.preview',{assetId:draft.id})).result.data
  assert.equal(before,(await api('render.preview',{assetId:source.id})).result.data)
  const mask=read((await api('render.preview',{assetId:draft.id,selection:true})).result.data)
  const art=read(before)
  let tp=0,extra=0,lost=0
  for(let y=0;y<art.h;y++) for(let x=0;x<art.w;x++){
    const expected=x>=9&&x<=11&&y>=3&&y<=9&&hex(get(art,x,y))==='#244894'
    const measured=!!get(mask,x,y)[3]
    if(expected&&measured)tp++
    else if(measured)extra++
    else if(expected)lost++
  }
  assert.deepEqual([tp,extra,lost],[19,0,0])
  // One-pixel correction happens on the selection mask, never on the reference artwork.
  await page.locator('[data-do="tool:select"]').click()
  const canvas=page.locator('#canvas')
  const bounds=await canvas.boundingBox()
  const mark=[bounds.x+10.5*bounds.width/28,bounds.y+5.5*bounds.height/32]
  async function brush(label,expected) {
    await btn('Selection controls').click()
    await btn(label).click()
    const done=response('selection.paint_mask')
    await page.mouse.click(...mark)
    assert.ok((await (await done).json()).ok)
    const updated=read((await api('render.preview',{assetId:draft.id,selection:true})).result.data)
    assert.equal(get(updated,10,5)[3],expected)
    return updated
  }
  await brush('Selection brush: remove pixels',0)
  const restoredMask=await brush('Selection brush: add pixels',255)
  assert.deepEqual(restoredMask,mask)
  assert.equal((await api('render.preview',{assetId:draft.id})).result.data,before)
  const look=await api('material_finish.preview',{assetId:draft.id,layerId,material:'glass',strength:100})
  const after=read(look.result.after)
  assert.ok(look.result.changedPixels>0)
  for(let y=0;y<art.h;y++) for(let x=0;x<art.w;x++)
    if(!get(mask,x,y)[3]) assert.deepEqual(get(art,x,y),get(after,x,y))
  const labeled=golden.layers.find(l=>l.name.startsWith('Glass |'))
  const fromLayer=(await api('material_regions.preview',{assetId:golden.id,layerId:labeled.id})).result
  assert.deepEqual(new Set(fromLayer.regions.map(r=>r.evidence)),new Set(['layer-name']))
  assert.ok(fromLayer.regions.every(r=>r.material==='glass'))
  assert.equal((await api('render.preview',{assetId:golden.id})).result.data,approved)
  const strip=bitmap(100,32)
  ;[before,scan.result.data,one.result.data].forEach((pngData,i)=>blit(strip,read(pngData),i*36,0))
  save('SpriteForge-Raf-Saheler.png',png(resize(strip,600,192)))
  save('material-region-project.spriteforge',(await api('project.export_file')).result.data)
  save('proof.json',Buffer.from(JSON.stringify({independentAnchors:hits.length,
    bluePixels:{truePositive:tp,extra,lost},rawProposals:regions.length,unknown:regions.length,
    unassignedPixels:scan.result.omittedPixels,layerLabelRegions:fromLayer.regions.length,
    confirmedFinishPixelChanges:look.result.changedPixels},null,2)))
  for(let i=0;i<3;i++){
    const undoing=response('history.undo')
    await btn('Undo (Ctrl+Z)').click()
    assert.ok((await (await undoing).json()).ok)
    await page.waitForTimeout(150)
  }
  assert.equal((await api('asset.inspect',{assetId:draft.id})).result.asset.hasSelection,false)
  assert.deepEqual(failures,[])
  console.log('Browser and compact/lean MCP render identical overlays. Independent 11 bottle anchors map to distinct candidates; one manually checked blue body 19 correct pixels, 0 extra, 0 lost. Selection-only brush corrected and restored a pixel.')
} finally {
  await client.close()
  await browser?.close()
  await server.stop()
  rmSync(temp,{recursive:true,force:true})
}
