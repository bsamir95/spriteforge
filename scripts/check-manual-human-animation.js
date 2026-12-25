import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { decode, bitmap, blit, png, resize } from '../core/raster.js'
import { testServer } from './test-server.js'

const out = resolve(process.argv[2] ?? 'output/manual-animation-workflow/human')
await mkdir(out, { recursive: true })
const source = await readFile('sample/character-dimensional-rig-pro/native-skin/canonical-skin.spriteforge')
const originalHash = createHash('sha256').update(source).digest('hex')
const sourceProof = JSON.parse(await readFile('sample/character-dimensional-rig-pro/native-skin/proof.json', 'utf8'))
const sourceId = sourceProof.records.right.assetId
const server = await testServer()
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.SPRITEFORGE_BROWSER_PATH || process.env.CHROMIUM || undefined, args: ['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width: 1440, height: 1040 }, acceptDownloads: true })
  page.setDefaultTimeout(20000)
  const errors = [], mutations = [], actions = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('request', r => {if(r.url().endsWith('/api/call')) {const v = r.postDataJSON(); if (v?.tool) mutations.push(v.tool)}})
  const dialog = page.getByRole('dialog')
  const b = (name, root = page) => root.getByRole('button', { name, exact: true })
  const wait = tool => page.waitForResponse(r => r.url().endsWith('/api/call') && r.request().postDataJSON()?.tool === tool)
  const done = async promise => {const r=await promise; const j=await r.json(); assert.ok(j.ok, `${r.request().postDataJSON().tool}: ${j.error?.message}`); return j}
  const ready = v => page.waitForFunction(v => import('/app.js').then(a=>a.s.version===v), v)
  const api = async (tool, args = {}) => {
    const r = await page.evaluate(async ([tool,args])=>(await import('/app.js')).api(tool,args),[tool,args])
    assert.ok(r.ok, r.error?.message); return r
  }
  const inspect = id => api('asset.inspect',{assetId:id}).then(j=>j.result.asset)
  const render = async (id, frame = 0, layerId) => decode(Buffer.from((await api('render.preview',{assetId:id,frame,...(layerId?{layerId}:{})})).result.data,'base64'))
  const hash = data => createHash('sha256').update(data).digest('hex')
  const choose = async i => {
    const btn=b('Frame '+(i+1))
    await btn.scrollIntoViewIfNeeded()
    await btn.click()
    await page.waitForFunction(i=>import('/app.js').then(a=>a.s.frame===i),i)
  }
  const saveDialog = async (tool, label = 'Save') => {
    const pending = wait(tool)
    await b(label,dialog).click()
    const j = await done(pending)
    await dialog.waitFor({state:'hidden'}); await ready(j.version)
    return j
  }
  const duplicateFrame = async i => {
    await choose(i)
    const pending=wait('timeline.frame')
    await b('Duplicate frame').click()
    const j=await done(pending); await ready(j.version)
    await page.waitForFunction(i=>import('/app.js').then(a=>a.s.frame===i+1),i)
    actions.push('Duplicate frame '+(i+1))
  }
  const settings = async (i, tag, duration, event='') => {
    await choose(i); await b('Frame settings').click()
    await dialog.locator('[name=tag]').fill(tag)
    await dialog.locator('[name=duration]').fill(String(duration))
    await dialog.locator('[name=event]').fill(event)
    await saveDialog('timeline.frame')
    actions.push('Set tag/duration/event '+(i+1)+' '+tag)
  }
  const clip = async (i, order) => {
    await choose(i); await b('Clip settings').click()
    await dialog.locator('[name=direction]').selectOption('right')
    await dialog.locator('[name=playback]').selectOption('once')
    await dialog.locator('[name=order]').fill(order.map(i=>i+1).join(', '))
    await saveDialog('timeline.clip')
    actions.push('Set one-shot clip order '+order.join(','))
  }
  const pose = async (i,bone,{x=0,y=0,degrees=0}) => {
    await choose(i); await b('Rig tools').click(); await b('Edit bone pose').click()
    await dialog.locator('[name=boneId]').selectOption(bone)
    for(const [name,val] of Object.entries({x,y,degrees})) await dialog.locator('[name='+name+']').fill(String(val))
    await saveDialog('skeleton.pose')
    actions.push('Adjust '+bone+' in frame '+(i+1))
  }

  await page.goto(server.url); await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
  await page.locator('#project').click(); await b('Open editable project').click()
  await dialog.locator('[name=projectFile]').setInputFiles({name:'canonical-skin.spriteforge',mimeType:'application/json',buffer:source})
  const importing=wait('project.import_file'); await b('Open project',dialog).click()
  const imported=await done(importing); const projectId=imported.result.id
  await dialog.waitFor({state:'hidden'}); await page.waitForFunction(id=>import('/app.js').then(a=>a.s.projectId===id),projectId)
  // Navigation selects existing asset in same imported source without modifying it.
  await page.goto(server.url+'?project='+encodeURIComponent(projectId)+'&asset='+encodeURIComponent(sourceId))
  await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),sourceId)
  const original = await inspect(sourceId), originalImage=await render(sourceId)
  assert.equal(original.frames.length,1); assert.equal(original.skeleton.bones.length,16)
  assert.equal(original.frames[0].tag, 'Idle')
  assert.ok(!original.frames.some(f=>/attack|jump/i.test(f.tag??'')))
  await page.locator('[data-do=properties]').click(); await b('Duplicate asset').waitFor();
  const dup=wait('asset.duplicate'); await b('Duplicate asset').click(); const copied=await done(dup); await ready(copied.version)
  const assetId=copied.result.assetId
  assert.ok(assetId && assetId !== sourceId); await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),assetId)
  assert.deepEqual((await render(assetId)).data, originalImage.data)
  await b('Animation').click()
  await b('Show skeleton').click()
  await page.locator('#skeleton-overlay').waitFor({state:'visible'})
  // First duplicate each still-neutral image before manipulating the joints.
  for(let i=0;i<10;i++) await duplicateFrame(i)
  console.log('Duplicated 10 neutral frames')
  const plan=[
    [1,'Manual attack',120,'anticipate'],
    [2,'Manual attack',90,'impact'],
    [3,'Manual attack',160,'recover'],
    [4,'Manual jump',100,'crouch'],
    [5,'Manual jump',90,'takeoff'],
    [6,'Manual jump',160,'airborne'],
    [7,'Manual jump',120,'land'],
    [8,'Manual death',120,'stagger'],
    [9,'Manual death',140,'fall'],
    [10,'Manual death',600,'down'],
  ]
  for(const args of plan) await settings(...args)
  console.log('Tagged attack, jump and death frames')
  // Compose every pose via visible form controls: side-on unarmed strike.
  await pose(1,'near-upper-arm',{degrees:20}); await pose(1,'near-forearm',{degrees:-70})
  await pose(1,'hips',{x:-1,y:1}); await pose(1,'head',{degrees:-6})
  await pose(2,'near-upper-arm',{degrees:-77}); await pose(2,'near-forearm',{degrees:-9})
  await pose(2,'hips',{x:1}); await pose(2,'torso',{degrees:-6})
  await pose(3,'near-upper-arm',{degrees:-32}); await pose(3,'near-forearm',{degrees:-48})
  // Jump: crouch at baseline, lift whole root, bend knees at apex, land.
  await pose(4,'hips',{y:2}); await pose(4,'near-thigh',{degrees:24}); await pose(4,'near-shin',{degrees:-46})
  await pose(4,'far-thigh',{degrees:-18}); await pose(4,'far-shin',{degrees:30})
  await pose(5,'root',{y:-3}); await pose(5,'near-upper-arm',{degrees:-20})
  await pose(6,'root',{y:-6}); await pose(6,'near-thigh',{degrees:30}); await pose(6,'near-shin',{degrees:-45})
  await pose(6,'far-thigh',{degrees:-24}); await pose(6,'far-shin',{degrees:29})
  await pose(6,'near-upper-arm',{degrees:-28}); await pose(6,'near-forearm',{degrees:-38})
  await pose(7,'hips',{y:1}); await pose(7,'near-thigh',{degrees:12}); await pose(7,'near-shin',{degrees:-20})
  await pose(8,'root',{x:-2,y:-1,degrees:14}); await pose(8,'near-upper-arm',{degrees:-31})
  await pose(9,'root',{x:-6,y:-3,degrees:53}); await pose(9,'near-upper-arm',{degrees:-20})
  await pose(10,'root',{x:-10,y:-4,degrees:87}); await pose(10,'near-upper-arm',{degrees:-8})
  console.log('Authored all bone poses')
  await clip(1,[1,2,2,3])
  await clip(4,[4,5,6,6,7])
  await clip(8,[8,9,10])
  const authored=await inspect(assetId)
  assert.equal(authored.frames.length,11)
  assert.equal(authored.skeleton.bones.length,16)
  for(const [i,tag,duration,event] of plan) assert.deepEqual([authored.frames[i].tag,authored.frames[i].duration,authored.frames[i].event],[tag,duration,event])
  const expectedClips=[['Manual attack',[1,2,2,3]],['Manual jump',[4,5,6,6,7]],['Manual death',[8,9,10]]]
  for(const [tag,order] of expectedClips){
    const c=authored.clips.find(c=>c.tag===tag); assert.equal(c.loop,false); assert.equal(c.direction,'right'); assert.deepEqual(c.order,order)
  }
  const images=await Promise.all(authored.frames.map((_,i)=>render(assetId,i)))
  assert.equal(new Set(images.map(im=>hash(im.data))).size,11)
  assert.deepEqual(images[0].data,originalImage.data)
  // Manual cel edit on one selected frame using visible pixel pencil.
  await page.locator('[data-do=layers]').click();
  const editFrame=2, chosenLayer=authored.layers.find(l=>l.name==='Torso')
  const layerImage=await render(assetId,editFrame,chosenLayer.id), current=images[editFrame]
  const palette=await page.locator('[data-do^="pick:#"]').evaluateAll(ns=>ns.map(n=>n.dataset.do.slice(5)))
  let target, chosenColor
  for(let y=0;y<32&&!target;y++) for(let x=0;x<32;x++) {
    const i=(y*32+x)*4
    if(layerImage.data[i+3]===255&&layerImage.data.subarray(i,i+4).equals(current.data.subarray(i,i+4))){
      const oldHex='#'+layerImage.data.subarray(i,i+3).toString('hex')
      const contrast=palette.find(c=>/^#[0-9a-f]{6}$/i.test(c)&&c.toLowerCase()!==oldHex&&c!=='#000000')
      if(contrast){target=[x,y]; chosenColor=contrast;break}
    }
  }
  assert.ok(target&&chosenColor, 'Need visible isolated torso pixel and alternate palette color')
  await choose(editFrame)
  const layer=page.locator('[data-layer="'+chosenLayer.id+'"]')
  await layer.click()
  await page.locator('[data-do="pick:'+chosenColor+'" i]').click()
  await b('Show skeleton').click()
  await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
  const box=await page.locator('#canvas').boundingBox(); assert.ok(box.width>=32)
  const stroke=wait('draw.stroke')
  await page.mouse.click(box.x+(target[0]+.5)*box.width/32,box.y+(target[1]+.5)*box.height/32)
  const painted=await done(stroke); await ready(painted.version)
  const newIm=await render(assetId,editFrame)
  let changedPixels=0
  for(let i=0;i<newIm.data.length;i+=4)if(!newIm.data.subarray(i,i+4).equals(current.data.subarray(i,i+4)))changedPixels++
  assert.ok(changedPixels>=1)
  for(let i=0;i<images.length;i++) if(i!==editFrame) assert.deepEqual((await render(assetId,i)).data,images[i].data)
  // Confirm one Undo restores only edited cel and timing/poses, then Redo reapplies.
  let pending=wait('history.undo'); await page.locator('[data-do=undo]').click(); await ready((await done(pending)).version)
  assert.deepEqual((await render(assetId,editFrame)).data,current.data)
  pending=wait('history.redo'); await page.locator('[data-do=redo]').click(); await ready((await done(pending)).version)
  assert.deepEqual((await render(assetId,editFrame)).data,newIm.data)
  images[editFrame]=newIm
  actions.push('Draw native pixel on attack cel, Undo, Redo')
  // Real one-shot playback in given clip: repeated holds are verified via manual frame stepping.
  await page.locator('#clip').selectOption('Manual attack')
  await page.waitForFunction(()=>import('/app.js').then(a=>a.s.frame===1))
  const observed=[1]
  for(let i=0;i<3;i++){
    await b('Next frame').click()
    observed.push(await page.evaluate(()=>import('/app.js').then(a=>a.s.frame)))
  }
  assert.deepEqual(observed,[1,2,2,3])
  await page.clock.install()
  await b('Play / pause').click(); await page.clock.runFor(470)
  await page.waitForFunction(()=>import('/app.js').then(a=>a.s.frame===3))
  await page.clock.runFor(600)
  assert.equal(await page.evaluate(()=>import('/app.js').then(a=>a.s.frame)),3)
  await b('Show skeleton').click()
  await page.screenshot({path:join(out,'attack-editor.png')})
  await page.locator('#clip').selectOption('Manual jump')
  await page.waitForFunction(()=>import('/app.js').then(a=>a.s.frame===4))
  await b('Play / pause').click(); await page.clock.runFor(360)
  await page.screenshot({path:join(out,'jump-editor.png')})
  await page.clock.runFor(600)
  assert.equal(await page.evaluate(()=>import('/app.js').then(a=>a.s.frame)),7)

  // Actual user export through menu with clip metadata, and editable project backup.
  await page.locator('#clip').selectOption('Manual death')
  await b('Play / pause').click(); await page.clock.runFor(1000)
  assert.equal(await page.evaluate(()=>import('/app.js').then(a=>a.s.frame)),10)
  await page.screenshot({path:join(out,'death-editor.png')})
  console.log('One shot playback checked')
  await b('Export asset').click()
  await dialog.locator('[name=format]').selectOption('sheet')
  await dialog.locator('[name=tag]').selectOption('Manual attack')
  const attackDownload=page.waitForEvent('download'); await b('Download',dialog).click()
  await (await attackDownload).saveAs(join(out,'manual-attack.zip'))
  await dialog.waitFor({state:'hidden'})
  const attackContents=unzipSync(await readFile(join(out,'manual-attack.zip')))
  await b('Export asset').click()
  await dialog.locator('[name=format]').selectOption('phaser')
  const engineDownload=page.waitForEvent('download'); await b('Download',dialog).click()
  await (await engineDownload).saveAs(join(out,'manual-human-phaser.zip'))
  await dialog.waitFor({state:'hidden'})
  const engineFiles=unzipSync(await readFile(join(out,'manual-human-phaser.zip')))
  const engineMeta=JSON.parse(Buffer.from(engineFiles['animations.json']).toString())
  for(const [tag,order] of expectedClips){
    const c=engineMeta.find(c=>c.tag===tag); assert.equal(c.loop,false)
    assert.deepEqual(c.frames.map(f=>f.index),order)
    assert.deepEqual(c.frames.map(f=>f.ms),order.map(i=>authored.frames[i].duration))
    assert.deepEqual(c.frames.map(f=>f.event||null),order.map(i=>authored.frames[i].event||null))
  }
  await page.locator('#project').click(); const fileDownload=page.waitForEvent('download')
  await b('Save editable project').click(); await (await fileDownload).saveAs(join(out,'manual-human.spriteforge'))
  const saved=await readFile(join(out,'manual-human.spriteforge'))
  await page.locator('#project').click(); await b('Open editable project').click()
  await dialog.locator('[name=projectFile]').setInputFiles({name:'manual-human.spriteforge',mimeType:'application/json',buffer:saved})
  const restored=wait('project.import_file'); await b('Open project',dialog).click()
  const reopened=await done(restored)
  await dialog.waitFor({state:'hidden'})
  await page.waitForFunction(id=>import('/app.js').then(a=>a.s.projectId===id),reopened.result.id)
  const ra=await inspect(assetId)
  assert.deepEqual(ra.skeleton,authored.skeleton)
  assert.deepEqual(ra.clips,authored.clips)
  for(let i=0;i<11;i++) assert.deepEqual((await render(assetId,i)).data,images[i].data)
  assert.deepEqual((await render(sourceId)).data,originalImage.data)
  assert.deepEqual((await inspect(sourceId)).frames,original.frames)
  assert.equal(hash(await readFile('sample/character-dimensional-rig-pro/native-skin/canonical-skin.spriteforge')),originalHash)
  const sheet=bitmap(32*4,32*3)
  for(let i=0;i<11;i++) blit(sheet,images[i],32*(i%4),32*Math.floor(i/4))
  await writeFile(join(out,'native-1x.png'),png(sheet))
  await writeFile(join(out,'native-4x.png'),png(resize(sheet,sheet.w*4,sheet.h*4)))
  const report={sourceHash:originalHash,assetId,sourceId,sourceUnchanged:true,manualAuthoring:true,bones:16,layers:authored.layers.length,frames:11,clips:expectedClips.map(([tag,order])=>({tag,order,loop:false,ms:order.map(i=>authored.frames[i].duration),events:order.map(i=>authored.frames[i].event)})),frameHashes:images.map(im=>hash(im.data)),changedCelPixels:changedPixels,manualPoseOperations:actions.filter(x=>x.startsWith('Adjust')).length,actions,actualAttackHoldOrder:observed,oneShotStops:true,attackSheetFiles:Object.keys(attackContents),engineExportExact:true,editableRestoreExact:true,errors,mutationToolNames:[...new Set(mutations)],limitation:'Numeric modal bone authoring; one direction; editable diagnostic not premium artwork, no generator, attack is unarmed.'}
  assert.deepEqual(errors,[])
  await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
  console.log('PASS manual human attack, jump and death: actual rig, timeline, cel, preview, Phaser export and portable reopening.')
} finally {await browser?.close();await server.stop()}
