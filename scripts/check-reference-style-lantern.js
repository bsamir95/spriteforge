import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { testServer } from './test-server.js'
import { finishPotionShelf, potionShelfSource, shelfSwatches } from './reference-potion-shelf.js'
import { studio } from '../sdk.js'
import { bitmap, blit, decode, get, hex, png, region, resize } from '../core/raster.js'

const external = process.argv.slice(2).find(arg=>arg.startsWith('--shelf='))?.slice(8)
const ceramic = !external && process.argv.includes('--ceramic')
const subjectHeight = external ? 36 : 32
const caseName = external ? 'Iksir-Refi' : ceramic ? 'Kuze' : 'Fener'
const out = resolve(process.argv.slice(2).find(arg=>!arg.startsWith('--')) || (external ? 'output/shelf-pilot' : ceramic ? 'output/ceramic-pilot' : 'output/lantern-pilot'))
const projectFile = caseName+'-Reference-Lab.spriteforge'
mkdirSync(out, { recursive: true })
const sdk = studio({ database: ':memory:' })
const call = async (tool, args={}, projectId) => (await sdk.call(tool, {...args,...(projectId ? { projectId } : {})})).result
const save = (name, data) => writeFileSync(join(out,name),Buffer.isBuffer(data) ? data : Buffer.from(data,'base64'))
const current = {}
const base = (tool,args) => call(tool,args,current.id)
const render = async (assetId, opts={}) => (await base('render.preview',{...opts,assetId})).data
const art = () => Array.from({length:32},()=>Array(32).fill('.'))
function rect(a,x0,y0,x1,y1,key) {
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) a[y][x]=key
}
const dot = (a, x, y, key) => rect(a,x,y,x,y,key)
function horizontalRuns(grid, toColor, assetId, layerId) {
  const steps=[]
  grid.forEach((row,y) => {
    for(let x=0;x<row.length;) {
      const key=row[x]; let end=x
      while(row[end+1]===key) end++
      if(key!=='.') steps.push({tool:'draw.stroke',args:{assetId,layerId,color:toColor[key],
        kind:'line',points:[[x,y],[end,y]]}})
      x=end+1
    }
  })
  return steps
}
async function draw(assetId, layerId, grid, palette) {
  const steps = horizontalRuns(grid,palette,assetId,layerId)
  for(let i=0;i<steps.length;i+=32) await base('workflow.batch',{steps:steps.slice(i,i+32)})
  return steps.length
}
function lamp(relit) {
  const a = art()
  // Asymmetric carrying ring, stepped cap, tapered casing and an inset pane.
  rect(a,14,3,18,3,'O');rect(a,12,4,20,4,'O')
  rect(a,11,5,13,8,'O');rect(a,19,5,21,7,'O');rect(a,18,8,20,8,'O')
  rect(a,12,5,13,6,relit?'H':'M');rect(a,14,4,16,4,relit?'H':'M');dot(a,20,6,relit?'D':'H')
  rect(a,12,8,19,9,'O');rect(a,10,9,21,10,'O');rect(a,8,10,23,12,'O')
  rect(a,9,12,22,23,'O');rect(a,8,24,23,27,'O');rect(a,10,28,21,28,'O')
  rect(a,11,10,20,10,'M');rect(a,9,11,22,11,'M')
  rect(a,10,12,21,12,'D')
  rect(a,11,14,20,22,'G');rect(a,12,13,19,23,'G')
  rect(a,9,15,10,22,'C');rect(a,21,15,22,22,'D')
  rect(a,9,24,22,25,'M');rect(a,9,26,22,26,'D');rect(a,10,27,21,27,'D')
  if (relit) {
    rect(a,11,10,17,10,'H');rect(a,9,11,11,11,'H')
    rect(a,18,11,22,11,'D');rect(a,20,12,21,12,'O')
    rect(a,11,15,11,20,'I');rect(a,12,14,15,14,'I');dot(a,12,15,'W')
    rect(a,19,16,20,22,'J');rect(a,17,21,18,23,'J');rect(a,18,22,20,22,'J')
    rect(a,9,16,9,19,'M');rect(a,10,20,10,22,'D')
    rect(a,9,24,14,24,'H');rect(a,10,25,12,25,'H');rect(a,17,25,22,25,'D')
    dot(a,8,25,'D');dot(a,9,25,'I');dot(a,11,27,'C')
    // Flame and small grille read at 1×; darkest lower edge makes the pane recess visible.
    rect(a,14,19,16,21,'I');rect(a,14,20,15,21,'W');dot(a,15,18,'I')
    rect(a,16,14,16,17,'C');rect(a,16,22,16,23,'C')
  } else {
    rect(a,18,10,20,10,'H');rect(a,19,11,22,11,'H')
    rect(a,11,14,12,20,'J');rect(a,18,15,20,21,'I');dot(a,19,16,'W')
    rect(a,19,24,22,24,'H');rect(a,20,25,22,25,'H')
    rect(a,16,14,16,23,'C')
  }
  return a
}
function jug(relit) {
  const a=art()
  // Rolled lip and inset opening, a large curved body and an off-center open handle.
  rect(a,11,3,18,3,'O');rect(a,9,4,20,6,'O');rect(a,10,7,19,8,'O')
  rect(a,11,9,18,11,'O');rect(a,9,12,20,12,'O');rect(a,8,13,21,14,'O')
  rect(a,7,15,22,16,'O');rect(a,6,17,22,23,'O');rect(a,7,24,21,25,'O')
  rect(a,8,26,20,26,'O');rect(a,9,27,19,27,'O');rect(a,10,28,18,28,'O')
  rect(a,19,9,23,10,'O');rect(a,22,10,24,11,'O');rect(a,23,11,25,16,'O')
  rect(a,22,16,24,17,'O');rect(a,21,17,23,18,'O')
  rect(a,20,10,22,10,relit?'M':'D');rect(a,23,11,23,12,relit?'M':'C')
  rect(a,24,12,24,15,'C');rect(a,23,15,23,16,'D')
  rect(a,11,5,18,5,'D');rect(a,12,5,17,5,'O')
  rect(a,11,6,19,6,'M');rect(a,11,7,18,7,'C')
  rect(a,12,8,17,11,'C');rect(a,10,12,19,13,'M')
  rect(a,9,14,20,15,'M');rect(a,8,16,21,17,'M')
  rect(a,7,18,21,23,'C');rect(a,8,24,20,24,'C')
  rect(a,9,25,20,25,'D');rect(a,10,26,19,26,'D')
  rect(a,10,27,18,27,'D')
  // The same two ochre stripe segments are painted decoration, not specular light.
  rect(a,10,20,16,20,'M');rect(a,17,19,19,19,'M')
  if(relit) {
    rect(a,11,4,15,4,'M');rect(a,11,6,14,6,'H')
    rect(a,12,8,14,11,'M');dot(a,13,9,'H');rect(a,17,8,18,10,'D')
    rect(a,12,12,15,12,'H');rect(a,10,13,15,13,'H')
    rect(a,10,14,13,14,'H');rect(a,9,15,13,15,'H')
    rect(a,9,16,12,16,'H');dot(a,10,14,'I');dot(a,9,16,'I')
    rect(a,19,13,20,15,'C');rect(a,20,16,21,17,'C')
    rect(a,21,18,21,23,'D');rect(a,19,21,20,24,'D');rect(a,17,24,18,26,'D')
    rect(a,8,21,9,23,'M');rect(a,9,24,11,24,'M');dot(a,10,25,'C')
    // Two clay tones join into larger clusters rather than the lantern's thin shiny bars.
    rect(a,12,17,14,18,'M');rect(a,8,18,11,19,'M')
  } else {
    rect(a,17,4,18,4,'H');rect(a,17,6,19,6,'H');rect(a,16,8,17,11,'M')
    rect(a,15,12,18,12,'H');rect(a,15,13,19,13,'H')
    rect(a,16,14,20,16,'H');rect(a,17,16,20,17,'H');dot(a,19,15,'I')
    rect(a,7,19,8,23,'D');rect(a,9,23,10,24,'D')
    rect(a,18,21,21,22,'M');rect(a,17,23,20,23,'M')
  }
  return a
}
const palette={O:'#392938',D:'#6a3d38',C:'#8f5141',M:'#be7848',H:'#edb56e',G:'#aa704b',
  I:'#f7cc75',W:'#fff0a6',J:'#805348'}
const sourcePalette={O:'#2b3441',D:'#53484f',C:'#75566a',M:'#b47663',H:'#d2ba8b',G:'#99786c',
  I:'#dfc980',W:'#f0eca1',J:'#765960'}
const makeShape = ceramic ? jug : lamp
const read = data => decode(Buffer.from(data,'base64'))
try {
  current.id = (await call('project.create',{name:'Reference Lab | '+(external ? 'Potion shelf' : ceramic ? '32px Ceramic jug' : '32px Lantern')})).id
  const targetProfile=(await base('style.get')).style
  const targetColors=[...new Set([...Object.values(palette),...targetProfile.palette])]
  await base('style.update',{patch:{locked:false}})
  const make = async (name) => (await base('asset.create',{name,width:32,height:32})).asset
  const originalBytes = external && readFileSync(external)
  const original = external && decode(originalBytes)
  let src
  if(external) {
    // The source is opaque edge-to-edge. Preserve every pixel; add a transparent margin only.
    assert.deepEqual([original.w,original.h],[28,32])
    save('00-original-untouched.png',originalBytes)
    await base('image.import',{name:'00 Original | 28 x 32 CC0',png:originalBytes.toString('base64'),provenance:potionShelfSource,license:'CC0-1.0'})
    src=(await base('image.import',{name:'01 Reference | original pixels, padded only',
      png:png(blit(bitmap(32,subjectHeight),original,2,2)).toString('base64'),
      provenance:potionShelfSource,license:'CC0-1.0'})).asset
  } else {
    src = await make('01 Reference | right-side light')
    await draw(src.id,src.layers[0].id,makeShape(false),sourcePalette)
  }
  const source = await render(src.id)
  if(external) assert.deepEqual(region(read(source),2,2,28,32),original)
  save('01-reference.png',source)

  // Import exactly as a user would in Prepare reference image; do not hand-pick recolor pairs.
  await base('style.update',{patch:{palette:targetColors,locked:true,outlineColor:palette.O,
    lighting:'Upper left',shadow:'Down and right',perspective:'Three-quarter',tileSize:32,pixelScale:1}})
  const prep={data:source,width:32,height:subjectHeight,padding:external ? 2 : 3}
  const preview=await sdk.call('reference.prepare_preview',{...prep,projectId:current.id})
  const middle=(await base('reference.prepare_asset',{...prep,fingerprint:preview.result.fingerprint,
    expectedVersion:preview.version,name:'02 Palette only | no redraw'})).asset
  const baseline=await render(middle.id)
  assert.equal(baseline,preview.result.data)
  save('02-palette-only.png',baseline)
  const inks=external ? {...palette,...shelfSwatches} : palette
  const authored=external ? finishPotionShelf(original,{...palette,...Object.fromEntries(targetColors.map((c,i)=>['color'+i,c]))}) : null
  const finish=authored?.keys ?? makeShape(true)
  const b=read(baseline), o=read(source)
  assert.ok(b.data.equals(o.data)===false)
  for(let y=0;y<subjectHeight;y++) for(let x=0;x<32;x++) {
    assert.equal(Boolean(get(b,x,y)[3]), finish[y][x]!=='.','silhouette/pivot must not move')
    assert.equal(get(b,x,y)[3],get(o,x,y)[3])
  }
  const final=(await base('asset.duplicate',{assetId:middle.id,name:'03 SpriteForge redraw | upper-left light'})).asset
  const layers=[]
  let strokes=0
  const parts=authored?.parts ?? [[ceramic ? 'Authored clay and glaze lighting' : 'Authored contours, light and pane',finish]]
  for(const [name, pixels] of parts) {
    const layer=(await base('layer.create',{assetId:final.id,name})).layerId
    layers.push(layer)
    const differences=pixels.map((row,y)=>row.map((key,x)=> key!=='.' && hex(get(b,x,y))!==inks[key] ? key : '.'))
    strokes+=await draw(final.id,layer,differences,inks)
  }
  const finalData=await render(final.id)
  const f=read(finalData)
  save('03-native-redraw.png',finalData)
  let changed=0
  for(let y=0;y<subjectHeight;y++) for(let x=0;x<32;x++) {
    assert.equal(get(f,x,y)[3],get(o,x,y)[3])
    if(finish[y][x]!=='.') assert.equal(hex(get(f,x,y)),inks[finish[y][x]])
    if(!f.data.subarray((y*32+x)*4,(y*32+x)*4+4).equals(b.data.subarray((y*32+x)*4,(y*32+x)*4+4))) changed++
  }
  assert.ok(changed>30)
  if(ceramic) {
    for(const [x,y] of [[22,12],[22,13],[22,14]]) assert.equal(get(f,x,y)[3],0,'open handle must stay transparent')
    for(const [x,y] of [[10,20],[16,20],[17,19],[19,19]]) assert.equal(hex(get(f,x,y)),palette.M,'decorative stripe is not lighting')
    assert.equal(hex(get(f,14,5)),palette.O,'mouth must retain depth')
  }
  assert.equal(await render(src.id),source)
  assert.equal(await render(middle.id),baseline)
  assert.equal((await base('export.asset',{assetId:final.id,format:'png'})).data,finalData)

  // One stationary neighboring prop, made with the same 1px grid and upper-left key light.
  const crate = await make('Neighbor | weathered supply crate')
  const c=art()
  rect(c,5,16,24,27,'O');rect(c,7,12,27,15,'O');rect(c,24,15,27,23,'O')
  rect(c,7,17,23,25,'C');rect(c,7,19,23,19,'D');rect(c,7,22,23,22,'D')
  rect(c,9,13,25,15,'M');rect(c,10,13,20,13,'H');rect(c,7,16,21,16,'H')
  rect(c,24,16,26,22,'D');rect(c,24,23,25,24,'D')
  rect(c,8,17,9,25,'M');rect(c,21,17,22,25,'M')
  rect(c,8,18,8,20,'H');rect(c,21,23,21,24,'D');rect(c,7,26,23,26,'D')
  rect(c,13,20,16,20,'M');dot(c,12,23,'M');dot(c,18,21,'D')
  await draw(crate.id,crate.layers[0].id,c,palette)
  const shade=await make('Neighbor | common contact shadow')
  const shadow = art()
  rect(shadow,8,25,23,25,'O');rect(shadow,6,26,27,26,'O');rect(shadow,7,27,28,27,'O')
  rect(shadow,10,28,27,28,'O');rect(shadow,14,29,25,29,'O')
  await draw(shade.id,shade.layers[0].id,shadow,palette)
  await base('layer.update',{assetId:shade.id,layerId:shade.layers[0].id,patch:{opacity:.36}})

  const {assetId:mapId}=await base('tileset.save',{name:'Reference Lab ground',system:'blob47',
    materialPair:'grass-soil',surface:'natural',seed:51,grid:['0000','1111','1111','0000']})
  const scenes=[]
  for(const [index,assetId] of [src.id,middle.id,final.id].entries()) {
    const scene={mapId,spawn:[0,0],blocked:[],props:[
      {assetId:shade.id,x:43,y:74},{assetId:shade.id,x:77,y:74},
      {assetId,x:43,y:73},{assetId:crate.id,x:77,y:73}]}
    const savedScene=await base('scene.stage.save',{scene,name:'Review 0'+(index+1)})
    const rendered=await base('scene.stage.preview',{assetId:savedScene.assetId})
    assert.equal(rendered.width,128)
    assert.equal(rendered.height,128)
    scenes.push({id:savedScene.assetId,png:rendered.data})
    save('scene-'+(index+1)+'.png',rendered.data)
  }
  const renders=scenes.map(s=>read(s.png))
  for(const scene of renders.slice(1)) {
    for(let y=0;y<scene.h;y++) for(let x=0;x<scene.w;x++) {
      if(x>=27 && x<59 && y>=73-subjectHeight && y<73) continue
      assert.deepEqual(get(scene,x,y),get(renders[0],x,y),'nothing outside the subject may change')
    }
  }
  const sceneNative=bitmap(3*84+2*4,63)
  renders.forEach((scene,i)=>blit(sceneNative,region(scene,18,26,84,63),i*88,0))
  save('SpriteForge-'+caseName+'-Sahne-1x.png',png(sceneNative))
  const sheet=bitmap(780,204+subjectHeight*3)
  blit(sheet,resize(sceneNative,780,189))
  ;[source,baseline,finalData].forEach((data,i)=>blit(sheet,resize(read(data),96,subjectHeight*3),78+i*264,196))
  save('SpriteForge-'+caseName+'-Muqayise.png',png(sheet))
  const godot=await base('scene.stage.export',{assetId:scenes[2].id,target:'godot'})
  save(caseName+'-Godot.zip',godot.data)
  const portable=await base('project.export_file')
  save(projectFile,portable.data)
  const loaded=await base('project.import_file',{data:portable.data})
  for(const s of scenes) assert.equal((await call('scene.stage.preview',{assetId:s.id},loaded.id)).data,s.png)
  if(process.argv.includes('--browser')) {
    const smoke = mkdtempSync(join(out,'browser-smoke-'))
    const database = join(smoke,'proof.sqlite')
    const server=await testServer(database)
    let browser
    const client=new Client({name:'reference-lantern-smoke',version:'1'})
    try {
      browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined})
      const page=await browser.newPage({viewport:{width:1280,height:900}})
      await page.goto(server.url)
      await page.locator('#first-use').getByRole('button',{name:'Start here',exact:true}).click()
      const modal=page.getByRole('dialog')
      await modal.getByRole('button',{name:'Open editable project',exact:true}).click()
      await modal.getByLabel('Spriteforge project file').setInputFiles(join(out,projectFile))
      const incoming=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='project.import_file')
      await modal.getByRole('button',{name:'Open project',exact:true}).click()
      const imported=await (await incoming).json()
      assert.ok(imported.ok,imported.error?.message)
      await modal.waitFor({state:'hidden'})
      await page.locator('#assets').getByText(final.name,{exact:true}).click()
      const checkVisibility=async (action,target)=>{
        for(const layer of layers) {
          const overlay=page.locator('[data-layer="'+layer+'"]')
          const next=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='layer.update')
          await overlay.getByRole('button',{name:action,exact:true}).click()
          assert.ok((await (await next).json()).ok)
        }
        const r=await (await page.request.post(server.url+'/api/call',{data:{tool:'render.preview',
          args:{projectId:imported.result.id,assetId:final.id}}})).json()
        assert.equal(r.result.data,target)
      }
      await checkVisibility('Hide layer',baseline)
      await checkVisibility('Show layer',finalData)
      await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
        env:{...process.env,SPRITEFORGE_DB:database}}))
      const result=await client.callTool({name:'system.invoke',arguments:{tool:'scene.stage.preview',
        projectId:imported.result.id,args:{assetId:scenes[2].id}}})
      assert.equal(result.isError??false,false,JSON.stringify(result.structuredContent?.error))
      assert.equal(result.content.find(block=>block.type==='image')?.data,scenes[2].png)
      console.log('Browser reopened the native project; hiding the redraw restores the exact baseline, and compact MCP returns the same scene PNG.')
    } finally {
      await client.close()
      await browser?.close()
      await server.stop()
      rmSync(smoke,{recursive:true,force:true})
    }
  }
  console.log(JSON.stringify({out,strokes,changed,projectId:current.id,final:final.id,scenes:scenes.map(s=>s.id)},null,2))
} finally { sdk.close() }
