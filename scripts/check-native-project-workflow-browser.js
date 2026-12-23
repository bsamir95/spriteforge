// An authored project, not a generated/mock prop. The caller supplies the
// portable project containing locked style, native layered props, a saved
// scene, and a ready project-scoped brush preset.
import assert from 'node:assert/strict'
import { readFile,writeFile,mkdir,mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join,resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'
import { decode } from '../core/raster.js'
import { testServer } from './test-server.js'

const [file,outputArg]=process.argv.slice(2)
assert.ok(file,'Provide an original editable project containing a locked native style and a saved brush preset.')
const input=resolve(file), output=resolve(outputArg??'output/native-project-workflow')
const bytes=await readFile(input), portable=JSON.parse(bytes)
const source=portable.project
assert.ok(source.style.locked,'Source project palette must be locked')
assert.equal(source.style.pixelScale,1,'This native-pixel proof expects a one-pixel lattice')
assert.equal(source.style.tileSize,32)
const digest=b=>createHash('sha256').update(b).digest('hex')
const rgb=p=>'#'+Buffer.from(p).toString('hex')
const palette=new Set(source.style.palette.map(c=>c.toLowerCase()))
const temp=await mkdtemp(join(tmpdir(),'sf-native-authored-qa-'))
await mkdir(output,{recursive:true})
const db=join(temp,'project.sqlite')
const server=await testServer(db),sdk=studio({database:db})
const mcp=new Client({name:'native-authored-project-qa',version:'1'})
let browser
try{
  await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:db}}))
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:960}})
  page.setDefaultTimeout(25000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const pending=(tool,pageRef=page)=>pageRef.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const read=async event=>{const r=await(await event).json();assert.ok(r.ok,r.error?.message);return r}
  const button=(name,scope=page)=>scope.getByRole('button',{name,exact:true})
  const uiReady=(p=page)=>p.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.ready===c.dataset.url})
  const versionReady=(v,p=page)=>p.waitForFunction(async v=>(await import('/app.js')).s.version===v,v)
  async function importUI(p,buffer,name){
    await p.locator('#project').click()
    await button('Open editable project',p).click()
    const d=p.getByRole('dialog')
    await d.getByLabel('Spriteforge project file').setInputFiles({name,mimeType:'application/json',buffer})
    const op=pending('project.import_file',p)
    await button('Open project',d).click()
    const result=await read(op)
    await d.waitFor({state:'hidden'})
    await p.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,result.result.id)
    return result.result.id
  }
  await page.goto(server.url)
  let projectId=await importUI(page,bytes,'Native-authored.spriteforge')
  const api=async(tool,args={},pid=projectId,p=page)=>{
    const r=await(await p.request.post(server.url+'/api/call',{data:{tool,args:{projectId:pid,...args}}})).json()
    assert.ok(r.ok,tool+': '+r.error?.message);return r
  }
  const invoke=async(tool,args={},pid=projectId)=>{
    const {expectedVersion,...inner}=args
    const r=await mcp.callTool({name:'system.invoke',arguments:{projectId:pid,tool,args:inner,...(expectedVersion===undefined?{}:{expectedVersion})}})
    assert.equal(r.isError??false,false,JSON.stringify(r.structuredContent?.error))
    return {result:r.structuredContent.result,images:r.content.filter(x=>x.type==='image').map(x=>x.data)}
  }
  const start=await api('workspace.inspect'), assets=start.result.assets
  assert.deepEqual(start.result.style,source.style)
  assert.deepEqual(new Set(assets.map(a=>a.id)),new Set(Object.keys(source.assets)))
  const presets=(await api('scene.prop_brush_preset.list')).result.presets
  const preset=presets.find(p=>p.status==='ready'&&p.members.length>=2)
  assert.ok(preset,'Need an actual ready two-member brush family')
  const savedScene=assets.filter(a=>a.sceneStage).sort((a,b)=>(b.sceneStage.props?.length??0)-(a.sceneStage.props?.length??0))[0]
  assert.ok(savedScene,'Need an authored saved scene')
  const originalScene=await api('scene.stage.preview',{assetId:savedScene.id})
  const map=assets.find(a=>a.id===originalScene.result.scene.mapId)
  assert.ok(map?.grid?.length&&map.tileSize===32)
  assert.equal(originalScene.result.width,map.grid[0].length*32)
  assert.equal(originalScene.result.height,map.grid.length*32)
  const staticAssets=assets.filter(a=>!a.atlasId&&!a.tileset&&!a.sceneStage&&a.frames?.length===1)
  const sourcePng=new Map()
  const perAsset=[]
  for(const a of staticAssets){
    const data=(await api('render.preview',{assetId:a.id})).result.data
    const b=decode(Buffer.from(data,'base64'))
    assert.deepEqual([b.w,b.h],[a.width,a.height],a.name)
    let opaque=0,off=0,partial=0
    for(let i=0;i<b.data.length;i+=4){
      const alpha=b.data[i+3]
      if(alpha===255){opaque++;if(!palette.has(rgb(b.data.subarray(i,i+3))))off++}
      else if(alpha)partial++
    }
    assert.ok(opaque,a.name+' is not a visible native asset')
    assert.equal(off,0,a.name+' has opaque pixels outside its locked palette')
    sourcePng.set(a.id,data)
    perAsset.push({name:a.name,width:b.w,height:b.h,layers:a.layers.length,opaque,partial,offPaletteOpaque:off,sha256:digest(Buffer.from(data,'base64'))})
  }
  const original=assets.find(a=>a.id===preset.members[0].assetId)
  assert.ok(original?.layers.length>=2)
  assert.ok(original.pivot&&original.anchor)
  await page.locator('#assets [data-id="'+original.id+'"]').click()
  await uiReady()
  const colors=await page.locator('#palette .colors button').evaluateAll(bs=>bs.map(b=>b.getAttribute('aria-label').toLowerCase()))
  assert.deepEqual(colors,source.style.palette.map(c=>c.toLowerCase()),'Native palette rendered in real editor')
  await page.locator('[data-do=properties]').click()
  const duplicate=pending('asset.duplicate')
  await button('Duplicate asset').click()
  const copied=await read(duplicate)
  const copyId=copied.result.assetId
  assert.notEqual(copyId,original.id)
  await versionReady(copied.version)
  const descriptor=(await api('workspace.inspect')).result.assets.find(a=>a.id===copyId)
  assert.equal(descriptor.layers.length,original.layers.length)
  assert.equal((await api('render.preview',{assetId:copyId})).result.data,sourcePng.get(original.id))
  await page.locator('[data-do=layers]').click()
  const layer=[...descriptor.layers].reverse().find(l=>l.visible&&!l.locked&&l.opacity===1&&!l.vector)
  assert.ok(layer,'Choose a genuinely editable native layer')
  await page.locator('[data-layer="'+layer.id+'"]').click()
  const composite=decode(Buffer.from(sourcePng.get(original.id),'base64'))
  const frame=decode(Buffer.from((await api('render.preview',{assetId:copyId,layerId:layer.id})).result.data,'base64'))
  let sample
  for(let y=1;y<frame.h-1&&!sample;y++)for(let x=1;x<frame.w-1&&!sample;x++){
    const i=(y*frame.w+x)*4
    if(frame.data[i+3]===255&&frame.data.subarray(i,i+4).equals(composite.data.subarray(i,i+4)))
      sample={x,y,color:rgb(frame.data.subarray(i,i+3))}
  }
  assert.ok(sample,'No visible opaque pixel in editable layer')
  const color=source.style.palette.find(c=>c.toLowerCase()!==sample.color)
  await page.locator('[data-do="pick:'+color+'"]').click()
  await page.locator('[data-do="tool:pencil"]').click()
  await uiReady()
  const canvas=await page.locator('#canvas').boundingBox()
  assert.ok(canvas?.width&&canvas.height)
  const drawing=pending('draw.stroke')
  await page.mouse.click(canvas.x+(sample.x+.5)*canvas.width/composite.w,canvas.y+(sample.y+.5)*canvas.height/composite.h)
  const edit=await read(drawing)
  await versionReady(edit.version)
  const altered=await api('render.preview',{assetId:copyId})
  assert.notEqual(altered.result.data,sourcePng.get(original.id))
  assert.equal((await api('render.preview',{assetId:original.id})).result.data,sourcePng.get(original.id),'Original artwork unchanged')
  const changed=decode(Buffer.from(altered.result.data,'base64'))
  const changedPixelCount=composite.data.reduce((n,v,i)=>n+(i%4===0&&!composite.data.subarray(i,i+4).equals(changed.data.subarray(i,i+4))?1:0),0)
  assert.ok(changedPixelCount)
  await page.screenshot({path:join(output,'native-edit.png')})
  let u=pending('history.undo');await page.locator('[data-do=undo]').click();await versionReady((await read(u)).version)
  assert.equal((await api('render.preview',{assetId:copyId})).result.data,sourcePng.get(original.id))
  u=pending('history.undo');await page.locator('[data-do=undo]').click();await versionReady((await read(u)).version)
  assert.equal((await api('workspace.inspect')).result.assets.length,assets.length)

  // Reopen the actual saved scene first, then intentionally start an empty
  // draft over its real native map. No source scene or prop is overwritten.
  await button('Environment').click();await button('Scene Editor').click()
  const d=page.getByRole('dialog')
  const ready=()=>d.getByText('Scene preview ready.',{exact:true}).waitFor()
  await ready()
  await d.locator('[name=stageSaved]').selectOption(savedScene.id)
  const existing=pending('scene.stage.preview')
  await d.locator('[data-stage=open]').click()
  const opened=await read(existing);await ready()
  assert.equal(opened.result.data,originalScene.result.data)
  await d.locator('#stage-board img').scrollIntoViewIfNeeded()
  await page.screenshot({path:join(output,'native-saved-scene.png')})
  const newScene=pending('scene.stage.preview')
  await d.locator('[name=stageMap]').selectOption(map.id)
  const drafted=await read(newScene);await ready()
  assert.equal(drafted.result.scene.props.length,0)
  await d.locator('[name=stageName]').fill('Native preset workflow QA')
  await d.locator('#stage-brush summary').click()
  await d.locator('[name=brushSource]').selectOption('library')
  await d.locator('[name=brushPreset]').selectOption(preset.id)
  await d.locator('[data-stage=brushLoadPreset]').click()
  await d.getByText('Brush preset ready.',{exact:true}).waitFor()
  assert.equal(await d.locator('#stage-brush-library-members fieldset').count(),preset.members.length)
  // Pick a map-native feasible point using a read-only SDK probe; keyboard
  // Enter on actual UI tile invokes the exact accessibility brush stroke.
  const scene=drafted.result.scene,cols=map.grid[0].length,rows=map.grid.length
  const candidates=[]
  for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++){
    if(!preset.settings.allowedTerrain||preset.settings.allowedTerrain.includes(map.grid[y][x]))candidates.push([x,y])
  }
  candidates.sort((a,b)=>Math.abs(a[0]-cols/2)+Math.abs(a[1]-rows*.65)-Math.abs(b[0]-cols/2)-Math.abs(b[1]-rows*.65))
  let chosen,probe
  for(const cell of candidates.slice(0,24)){
    const point=[cell[0]*32+16,cell[1]*32+16]
    const r=await sdk.call('scene.prop_brush_preset.preview',{projectId,presetId:preset.id,scene,points:[point]})
    if(r.ok&&r.result.placed>(probe?.result.placed??0)){chosen=cell;probe=r}
    if(probe?.result.placed===preset.settings.requestedCount)break
  }
  assert.ok(chosen,'No feasible stroke candidate in actual map')
  await d.locator('[data-stage=brushStart]').click()
  await d.locator('[data-stage-cell="'+chosen.join(',')+'"]').press('Enter')
  assert.equal(await d.locator('[data-brush-overlay]').count(),1)
  const head=await api('workspace.inspect')
  const response=pending('scene.prop_brush_preset.preview')
  await d.locator('[data-stage=brushPreview]').click()
  const event=await response, preview=await read(event)
  const request=event.request().postDataJSON().args
  const {projectId:ignored,...args}=request
  assert.equal(preview.version,head.version)
  assert.ok(preview.result.placed>0)
  assert.deepEqual(preview.result,probe.result)
  const rest=await api('scene.prop_brush_preset.preview',args)
  const viaSdk=await sdk.call('scene.prop_brush_preset.preview',{projectId,...args})
  const viaMcp=await invoke('scene.prop_brush_preset.preview',args)
  assert.deepEqual(preview.result,rest.result)
  assert.deepEqual(preview.result,viaSdk.result)
  assert.deepEqual(viaMcp.images,[preview.result.data])
  assert.deepEqual(viaMcp.result.scene,preview.result.scene)
  assert.equal((await api('workspace.inspect')).version,head.version,'Read-only previews do not create history')
  await d.locator('#stage-brush-images').scrollIntoViewIfNeeded()
  await d.locator('[data-stage=brushSave]:enabled').waitFor()
  await page.screenshot({path:join(output,'native-preset-preview.png')})
  const saving=pending('scene.stage.save')
  await d.locator('[data-stage=brushSave]').click()
  const saved=await read(saving)
  assert.equal(saved.version,head.version+1)
  await ready()
  const written=(await api('scene.stage.preview',{assetId:saved.result.assetId})).result
  assert.deepEqual(written.scene,preview.result.scene)
  assert.equal(written.data,preview.result.data)
  assert.equal((await api('scene.stage.preview',{assetId:savedScene.id})).result.data,originalScene.result.data)
  await page.keyboard.press('Escape')
  await d.waitFor({state:'hidden'})
  u=pending('history.undo');await page.locator('[data-do=undo]').click();await versionReady((await read(u)).version)
  assert.equal((await api('workspace.inspect')).result.assets.length,assets.length,'One undo removes only test scene')
  for(const [id,data] of sourcePng)assert.equal((await api('render.preview',{assetId:id})).result.data,data)
  assert.equal((await api('scene.stage.preview',{assetId:savedScene.id})).result.data,originalScene.result.data)
  assert.deepEqual((await api('scene.prop_brush_preset.list')).result.presets,presets)
  assert.deepEqual((await api('workspace.inspect')).result.style,source.style)

  // Actual UI download and reopen in another project. Original archive bytes
  // and all authored images remain untouched.
  await page.locator('#project').click()
  const arriving=page.waitForEvent('download')
  await button('Save editable project').click()
  const archive=await readFile(await(await arriving).path())
  const reopened=await importUI(page,archive,'Native-reopened.spriteforge')
  assert.notEqual(reopened,projectId)
  projectId=reopened
  const rerender=await api('scene.stage.preview',{assetId:savedScene.id})
  assert.equal(rerender.result.data,originalScene.result.data)
  assert.deepEqual((await api('workspace.inspect')).result.style,source.style)
  assert.deepEqual((await api('scene.prop_brush_preset.list')).result.presets,presets)
  for(const [id,data] of sourcePng)assert.equal((await api('render.preview',{assetId:id})).result.data,data)
  // Real narrow Azerbaijani interface over the reopened project; this is a
  // separate read-only visual check, not a claim of full mobile editing.
  const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  const mobileErrors=[]
  mobile.on('pageerror',e=>mobileErrors.push(e.message))
  await mobile.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  await mobile.goto(server.url+'/?project='+projectId)
  await mobile.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,projectId)
  const mobileHead=(await api('workspace.inspect',{},projectId,mobile)).version
  await mobile.getByRole('button',{name:'Mühit',exact:true}).click()
  await mobile.getByRole('button',{name:'Səhnə redaktoru',exact:true}).click()
  const md=mobile.getByRole('dialog'),mobileReady=()=>md.getByText('Səhnə önizləməsi hazırdır.',{exact:true}).waitFor()
  await mobileReady()
  await md.locator('[name=stageSaved]').selectOption(savedScene.id)
  const mobileOpening=pending('scene.stage.preview',mobile)
  await md.locator('[data-stage=open]').click()
  assert.equal((await read(mobileOpening)).result.data,originalScene.result.data)
  await mobileReady()
  await md.locator('#stage-board img').scrollIntoViewIfNeeded()
  await mobile.screenshot({path:join(output,'native-saved-scene-390.png')})
  assert.equal((await api('workspace.inspect',{},projectId,mobile)).version,mobileHead)
  assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  assert.deepEqual(mobileErrors,[])
  await mobile.close()
  assert.deepEqual(await readFile(input),bytes)
  assert.deepEqual(errors,[])
  const report={sourceSha256:digest(bytes),profile:source.style.name,lockedPalette:source.style.palette,assetCount:assets.length,staticAssets:perAsset,editedProp:original.name,changedPixelCount,scene:savedScene.name,preset:preset.name,presetMembers:preset.members.length,brushPlaced:preview.result.placed,brushRequested:preview.result.requested,previewSha256:digest(Buffer.from(preview.result.data,'base64')),desktop:1440,mobileReadOnly:390,sourceUnchanged:true,transportParity:true,reopenExact:true}
  await writeFile(join(output,'native-workflow-qa.json'),JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report,null,2))
}finally{
  await browser?.close();await mcp.close();sdk.close();await server.stop();await rm(temp,{recursive:true,force:true})
}
