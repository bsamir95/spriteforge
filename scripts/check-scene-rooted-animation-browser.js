// Actual UI and engine export from a caller-supplied native animated tree
// portable project; no embedded third-party assets or giant fixtures.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {testServer} from './test-server.js'
import {scenePropRootFootprint} from '../public/scene-prop-animation.js'
const source=await readFile(process.argv[2]),output=resolve(process.argv[3]??'/tmp/rooted-browser')
const sourceAsset=Object.values(JSON.parse(source).project.assets).find(a=>a.name.includes('elm')&&a.frames.length>=2&&scenePropRootFootprint(a))
assert.ok(sourceAsset)
const root=scenePropRootFootprint(sourceAsset)
await mkdir(output,{recursive:true})
const server=await testServer(),report=[]
let browser
try{
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 for(const [az,width] of [[false,1440],[true,390]]){
  const page=await browser.newPage({viewport:{width,height:950},acceptDownloads:true,hasTouch:az})
  if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(25000)
  const pending=tool=>page.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
  const response=async p=>{const r=await(await p).json();assert.ok(r.ok,r.error?.message);return r}
  const d=page.getByRole('dialog'),b=(en,a,scope=d)=>scope.getByRole('button',{name:az?a:en,exact:true})
  const capture=async(tool,fn)=>{const p=pending(tool);await fn();return (await response(p)).result}
  const ready=()=>d.getByText(az?'Səhnə önizləməsi hazırdır.':'Scene preview ready.',{exact:true}).waitFor()
  await page.goto(server.url);await page.locator('#project').click()
  await b('Open editable project','Redaktə edilən layihəni aç',page).click()
  await d.locator('input[type=file]').setInputFiles({name:'Woodland.spriteforge',mimeType:'application/json',buffer:source})
  const imported=await capture('project.import_file',()=>b('Open project','Layihəni aç').click()),pid=imported.id
  await d.waitFor({state:'hidden'});await page.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,pid)
  const api=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId:pid,...args}}})).json();assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const sourceFrames=await Promise.all(sourceAsset.frames.map((_,frame)=>api('render.preview',{assetId:sourceAsset.id,frame}).then(r=>r.result.data)))
  const map=(await api('tileset.save',{name:'Rooted native test landscape',materialPair:'grass-water',grid:Array(8).fill('00000000')})).result
  const version=(await api('workspace.inspect')).version
  await page.reload();await page.waitForFunction(async v=>(await import('/app.js')).s.version===v,version)
  const open=async()=>{await b('Environment','Mühit',page).click();await b('Scene Editor','Səhnə redaktoru').click();await ready()}
  await open()
  const sel=n=>d.locator('[name='+n+']')
  assert.equal(await sel('stageMap').inputValue(),map.assetId)
  // Place rooted instance and default decorative twin from same real source.
  await sel('stageMode').selectOption('animate');await sel('stageAnimatedProp').selectOption(sourceAsset.id)
  assert.ok(await sel('stageFixedRoot').isVisible());assert.equal(await sel('stageFixedRoot').isChecked(),false)
  await sel('stageFixedRoot').check()
  await sel('stageAnimatedPhase').fill('100')
  const put=async cell=>{const p=await capture('scene.stage.preview',()=>d.locator('[data-stage-cell="'+cell+'"]').click());await ready();return p}
  let preview=await put('3,4')
  assert.deepEqual(preview.scene.props[0].anchor,root.anchor)
  assert.deepEqual(preview.scene.props[0].collisionFootprints,[root.box])
  assert.equal(preview.scene.props[0].animation.collisionMode,'fixed-root')
  await sel('stageFixedRoot').uncheck();await sel('stageAnimatedPhase').fill('400')
  preview=await put('6,4')
  assert.equal(preview.scene.props[1].animation.collisionMode,undefined)
  assert.equal(preview.scene.props[1].collisionFootprints,undefined)
  await sel('placedProp').selectOption('0')
  assert.ok(!await d.locator('#stage-footprint').isVisible())
  assert.match(await d.locator('#stage-selected-animation-info').textContent(),az?/sabit qalır/:/stays fixed/)
  await sel('stageSelectedAnimationPhase').fill('500')
  preview=await capture('scene.stage.preview',()=>b('Apply decor phase','Dekor fazasını tətbiq et').click());await ready()
  assert.equal(preview.scene.props[0].animation.phaseMs,500);assert.deepEqual(preview.scene.props[0].collisionFootprints,[root.box])
  await sel('stageName').fill('Rooted native proof')
  const saved=await capture('scene.stage.save',()=>b('Save scene','Səhnəni saxla').click());assert.deepEqual(saved.scene,preview.scene)
  await b('Close','Bağla').click();await open()
  await sel('stageSaved').selectOption(saved.assetId)
  const reopened=await capture('scene.stage.preview',()=>b('Open saved scene','Saxlanmış səhnəni aç').click());await ready()
  assert.deepEqual(reopened.scene,preview.scene);assert.equal(reopened.data,preview.data)
  assert.deepEqual(await Promise.all(sourceAsset.frames.map((_,frame)=>api('render.preview',{assetId:sourceAsset.id,frame}).then(r=>r.result.data))),sourceFrames)
  assert.equal(await d.evaluate(el=>el.scrollWidth>el.clientWidth+2),false)
  await d.screenshot({path:join(output,az?'az390.png':'en1440.png')})
  assert.deepEqual(errors,[])
  report.push({locale:az?'az':'en',width,sourceAssetId:sourceAsset.id,root,sourceFramesUnchanged:sourceFrames.length,previewSaveReopen:true,decorativeTwinStillNoCollision:true,phaseKeepsRoot:true,noOverflow:true})
  if(!az){
    // Use exact same authored source to export a clean collision-test map
    // with fixed centers and spawn for repeatable engine movement probes.
    const scene={...preview.scene,spawn:[1,4],props:[{...preview.scene.props[0],x:112,y:144,animation:{...preview.scene.props[0].animation,phaseMs:100}},{...preview.scene.props[1],x:192,y:144}]}
    for(const target of ['godot','phaser']){
      const z=unzipSync(Buffer.from((await api('scene.stage.export',{scene,target})).result.data,'base64')),dir=join(output,target)
      for(const [name,data] of Object.entries(z)){await mkdir(join(dir,name,'..'),{recursive:true});await writeFile(join(dir,name),data)}
    }
  }
  await page.close()
 }
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await browser?.close();await server.stop()}
