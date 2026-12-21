import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { decode } from '../core/raster.js'
import { testServer } from './test-server.js'

const output = resolve('output')
mkdirSync(output, { recursive: true })
const dir = mkdtempSync(join(output, 'clip-motion-'))
const database = join(dir,'studio.sqlite')
const engine = new Engine(database)
const seed = (tool,args) => {
  const result = engine.call(tool,args)
  assert.ok(result.ok,result.error?.message)
  return result.result
}
const make = archetype => seed('generator.create_character', { archetype, motion:'modular-study', facing:'right' })
const farmer = make('farmer'), orc = make('orc')
const walk = orc.asset.frames.flatMap(({tag},i)=> tag === 'walk' ? [i] : [])
const middle = walk[2], layerId = orc.asset.layers.find(layer=>layer.name==='Tunic').id
seed('skeleton.pose',{ assetId:farmer.assetId,index:middle,boneId:'torso',degrees:13 })
seed('draw.set_pixel',{ assetId:orc.assetId,layerId,frame:middle,x:15,y:22,color:'#f7c453' })
const original = seed('asset.inspect',{assetId:orc.assetId}).asset
const donor = seed('asset.inspect',{assetId:farmer.assetId}).asset
engine.store.db.close()

const server = await testServer(database)
const mcp = new Client({name:'clip-motion-pilot',version:'1'})
let browser
try {
  await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
    env:{...process.env,SPRITEFORGE_DB:database}}))
  const params={assetId:orc.assetId,sourceAssetId:farmer.assetId,tag:'walk'}
  const mcpPreview=await mcp.callTool({name:'system.invoke',arguments:{tool:'timeline.preview_clip_motion',args:params}})
  assert.ok(!mcpPreview.isError,JSON.stringify(mcpPreview.structuredContent?.error))
  const expected = mcpPreview.content.find(part=>part.type==='image')?.data
  assert.ok(expected)
  browser = await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM || undefined})
  const page = await browser.newPage({viewport:{width:1440,height:980}})
  page.setDefaultTimeout(45000)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
  const modal=page.getByRole('dialog')
  async function call(tool,args={}) {
    const res=await (await page.request.post(server.url+'/api/call',{data:{tool,args}})).json()
    assert.ok(res.ok,tool+': '+res.error?.message)
    return res.result
  }
  await page.goto(server.url+'?asset='+orc.assetId,{waitUntil:'domcontentloaded'})
  await button('Animation').click()
  await page.getByLabel('Animation clip').selectOption('walk')
  await button('Frame '+(middle+1)).click({force:true})
  await page.waitForFunction(index=>import('/app.js').then(app=>app.s.frame===index),middle)
  await button('Timeline tools').click()
  await button('Copy skeletal motion').click()
  await modal.locator('[name=sourceAssetId]').selectOption(farmer.assetId)
  const apply=button('Apply motion',modal)
  assert.ok(await apply.isDisabled())
  await button('Preview',modal).click()
  const pic=modal.getByRole('img',{name:'Current and proposed skeletal motion'})
  await pic.waitFor()
  await pic.evaluate(img=>img.decode())
  assert.equal((await pic.getAttribute('src')).split(',')[1],expected)
  await modal.screenshot({path:join(dir,'ork-hereket-muqayisesi.png')})
  writeFileSync(join(dir,'ork-hereket-kadrlari.png'),Buffer.from(expected,'base64'))
  await apply.click()
  await modal.waitFor({state:'hidden'})
  const orcAfter=(await call('asset.inspect',{assetId:orc.assetId})).asset
  assert.deepEqual(orcAfter.frames[middle].bonePose,donor.frames[middle].bonePose)
  assert.deepEqual(orcAfter.frames[middle].overrides,original.frames[middle].overrides)
  assert.deepEqual(orcAfter.layers,original.layers)
  assert.deepEqual((await call('asset.inspect',{assetId:farmer.assetId})).asset.frames,donor.frames)
  const proof={frames:[]}
  for (const frame of walk) {
    const {data}=await call('render.preview',{assetId:orc.assetId,frame})
    const {contacts}=await call('skeleton.inspect_pose',{assetId:orc.assetId,index:frame})
    assert.ok(contacts.length && contacts.every(c=>c.error<=.01))
    proof.frames.push({rgba:decode(Buffer.from(data,'base64')).data.toString('hex'),
      ms:original.frames[frame].duration,event:original.frames[frame].event??null})
  }
  const bundle=await call('export.engine',{engine:'godot',ids:[orc.assetId]})
  const pack=join(dir,'pack')
  mkdirSync(pack)
  for (const [name,bytes] of Object.entries(unzipSync(Buffer.from(bundle.data,'base64')))) {
    assert.match(name,/^[\w.-]+$/)
    writeFileSync(join(pack,name),bytes)
  }
  writeFileSync(join(dir,'proof.json'),JSON.stringify(proof))
  writeFileSync(join(dir,'project.godot'),'config_version=5\n[application]\nconfig/name="Transferred Orc walk"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
  copyFileSync(new URL('./fixtures/verify-hybrid-pilot.gd',import.meta.url),join(dir,'verify.gd'))
  function godot(args) {
    const result=spawnSync(process.env.GODOT||'godot',['--headless','--path',dir,...args],{encoding:'utf8',timeout:90000,
      env:{...process.env,XDG_CACHE_HOME:dir,XDG_CONFIG_HOME:dir,XDG_DATA_HOME:dir}})
    if (result.error) throw result.error
    assert.equal(result.status,0,result.stdout+result.stderr)
    return result.stdout
  }
  godot(['--import'])
  const log=godot(['--fixed-fps','60','--quit-after','600','--script','res://verify.gd'])
  assert.match(log,/HYBRID_PILOT_OK: 8 rendered frames/)
  writeFileSync(join(dir,'fermer-ork.spriteforge'),Buffer.from((await call('project.export_file')).data,'base64'))
  assert.deepEqual(errors,[])
  console.log('MCP preview matched the browser; Orc kept cels and artwork. '+log.trim())
} finally {
  await mcp.close()
  await browser?.close()
  await server.stop()
  console.log(dir)
}
