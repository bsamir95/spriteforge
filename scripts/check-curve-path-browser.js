import assert from 'node:assert/strict'
import { mkdir,readFile,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { testServer } from './test-server.js'

const output=resolve(process.argv[2]??'output/curve-path-browser')
const input=resolve(process.argv[3]??'sample/asset-production-pro/pilot10-quiet-materials/quiet-materials.spriteforge')
const bytes=await readFile(input),source=JSON.parse(bytes).project
const assets=Object.values(source.assets),quiet=assets.some(a=>a.name.startsWith('Quiet track'))
const fg=assets.find(a=>quiet?/Quiet track · scattered small shale/.test(a.name):/broad gravel/.test(a.name))
const bg=assets.find(a=>quiet?/Quiet meadow · sparse tufts/.test(a.name):/glade/.test(a.name))
const fgAlternates=assets.filter(a=>quiet?a.name.startsWith('Quiet track')&&a.id!==fg?.id:/scattered stones/.test(a.name))
const bgAlternates=assets.filter(a=>quiet?a.name.startsWith('Quiet meadow')&&a.id!==bg?.id:/scattered tufts/.test(a.name))
assert.ok(fg&&bg&&fgAlternates.length&&bgAlternates.length)
const materialSources=[fg,bg,...fgAlternates,...bgAlternates]
await mkdir(output,{recursive:true})
const server=await testServer()
let browser
try {
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||process.env.CHROMIUM||undefined})
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(18000)
 const pending=(tool,p=page)=>p.waitForResponse(r=>r.url()===server.url+'/api/call'&&r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
 const response=async e=>{const r=await(await e).json();assert.ok(r.ok,r.error?.message);return r}
 const d=page.getByRole('dialog'),button=name=>d.getByRole('button',{name,exact:true})
 async function open(p=page,az=false){
  await p.getByRole('button',{name:az?'Mühit':'Environment',exact:true}).click()
  await p.getByRole('dialog').getByRole('button',{name:az?'Əyri cığır studiyası':'Curve Path Studio',exact:true}).click()
 }
 await page.goto(server.url)
 await page.locator('#project').click();await page.getByRole('button',{name:'Open editable project',exact:true}).click()
 await d.getByLabel('Spriteforge project file').setInputFiles({name:'Native-forest.spriteforge',mimeType:'application/json',buffer:bytes})
 const imported=pending('project.import_file');await button('Open project').click();const pid=(await response(imported)).result.id
 await d.waitFor({state:'hidden'});await page.waitForFunction(async id=>(await import('/app.js')).s.projectId===id,pid)
 const call=async(tool,args={})=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId:pid,...args}}})).json();assert.ok(r.ok,r.error?.message);return r}
 const before=await call('workspace.inspect')
 const sourceBefore=await Promise.all(materialSources.map(a=>call('render.preview',{assetId:a.id})))
 await open()
 const stage=d.locator('#path-handles'),img=d.locator('#path-render')
 await d.locator('[name=pathForeground]').selectOption(fg.id);await d.locator('[name=pathBackground]').selectOption(bg.id)
 await d.getByText('Optional material alternatives',{exact:true}).click()
 await d.locator('[name=pathForegroundAlternates]').selectOption(fgAlternates.map(a=>a.id))
 await d.locator('[name=pathBackgroundAlternates]').selectOption(bgAlternates.map(a=>a.id))
 async function preview(){
  const p=pending('terrain.path.preview');await button('Preview curved path').click()
  const r=await response(p);await d.getByText('Path preview ready.',{exact:true}).waitFor();return r.result
 }
 const first=await preview()
 assert.equal(await img.getAttribute('src'),'data:image/png;base64,'+first.data)
 // True pointer drag in world coordinates; every move is drafted, not committed.
 await stage.scrollIntoViewIfNeeded()
 const box=await stage.boundingBox(),handle=stage.locator('[data-handle="1"]'),hb=await handle.boundingBox()
 const x=hb.x+hb.width/2,y=hb.y+hb.height/2
 const target={x:136,y:64}
 await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(box.x+target.x/320*box.width,box.y+target.y/192*box.height,{steps:4});await page.mouse.up()
 assert.equal(Number(await d.locator('[data-point="1"][data-coordinate=x]').inputValue()),target.x)
 assert.equal(Number(await d.locator('[data-point="1"][data-coordinate=y]').inputValue()),target.y)
 assert.ok(await button('Save path copy').isDisabled())
 const second=await preview();assert.notEqual(second.data,first.data)
 assert.deepEqual(second.recipe.paths[0][1],{...target,width:24})
 await button('Undo path edit').click();const undone=await preview();assert.equal(undone.data,first.data)
 // Real coordinate row edit and branch controls; preview must reflect authored geometry.
 const value=d.locator('[data-point="1"][data-coordinate=width]')
 await value.fill('34');await value.press('Tab')
 await button('Add path branch').click()
 await stage.scrollIntoViewIfNeeded()
 const branchBox=await stage.boundingBox()
 const p={x:275,y:120}
 await page.mouse.click(branchBox.x+p.x/320*branchBox.width,branchBox.y+p.y/192*branchBox.height)
 const final=await preview()
 assert.equal(final.recipe.paths.length,2);assert.equal(final.recipe.paths[0][1].width,34)
 assert.deepEqual(final.recipe.paths[1].at(-1),{...p,width:24})
 assert.equal((await call('workspace.inspect')).version,before.version)
 // Screenshot actual preview image, controls and original raster bytes.
 await stage.evaluate(el=>el.scrollIntoView({block:'center'}))
 await page.screenshot({path:join(output,'native-curve-editor.png')})
 await writeFile(join(output,'native-curve-preview.png'),Buffer.from(final.data,'base64'))
 const [download]=await Promise.all([page.waitForEvent('download'),button('Download path ZIP').click()])
 const zip=unzipSync(await readFile(await download.path()))
 assert.ok(zip['path.json']?.length)
 assert.ok(Object.keys(zip).filter(k=>k.endsWith('.png')).length>=3)
 const pngValues=Object.entries(zip).filter(([k])=>k.endsWith('.png')).map(([,v])=>Buffer.from(v).toString('base64'))
 assert.ok(pngValues.includes(final.data),'ZIP contains reviewed composite')
 assert.equal((await call('workspace.inspect')).version,before.version)
 const save=pending('terrain.path.save');await button('Save path copy').click();const saved=await response(save)
 await d.getByText('Editable path copy saved. One project Undo removes it.',{exact:true}).waitFor()
 const id=saved.result.assetId,desc=(await call('workspace.inspect')).result.assets.find(a=>a.id===id)
 assert.equal(desc.layers.length,2);assert.ok(desc.terrainPath)
 assert.deepEqual(desc.terrainPath.recipe,final.recipe)
 assert.equal((await call('render.preview',{assetId:id})).result.data,final.data)
 const afterSource=await Promise.all(materialSources.map(a=>call('render.preview',{assetId:a.id})))
 assert.deepEqual(afterSource.map(r=>r.result.data),sourceBefore.map(r=>r.result.data))
 await button('Close').click()
 // Saved selected asset opens with pinned source recipe and renders same PNG.
 const replay=pending('terrain.path.preview');await open();const replayed=await response(replay)
 await d.getByText('Path preview ready.',{exact:true}).waitFor()
 assert.equal(replayed.result.data,final.data)
 assert.ok(await d.locator('[name=pathForeground]').isDisabled())
 assert.match(await d.locator('#path-pinned-note').innerText(),/pinned textures/)
 await d.locator('[name=pathBranch]').selectOption({value:'0'})
 const changed=d.locator('[data-point="1"][data-coordinate=width]');await changed.fill('28');await changed.press('Tab')
 const fork=await preview();assert.notEqual(fork.data,final.data)
 const copy=pending('terrain.path.save');await button('Save path copy').click();const copied=await response(copy)
 await d.getByText('Editable path copy saved. One project Undo removes it.',{exact:true}).waitFor()
 assert.notEqual(copied.result.assetId,id)
 assert.equal((await call('render.preview',{assetId:id})).result.data,final.data)
 await button('Close').click()
 const undo=pending('history.undo');await page.locator('[data-do=undo]').click();await response(undo)
 assert.ok(!(await call('workspace.inspect')).result.assets.some(a=>a.id===copied.result.assetId))
 assert.ok((await call('workspace.inspect')).result.assets.some(a=>a.id===id))
 assert.deepEqual(errors,[])
 // Mobile AZ touchscreen: real tap on controls, no claim of full mobile authoring.
 const mobile=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 const me=[];mobile.on('pageerror',e=>me.push(e.message))
 await mobile.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
 await mobile.goto(server.url+'/?project='+pid+'&asset='+id);await open(mobile,true)
 const md=mobile.getByRole('dialog'),ms=md.locator('#path-handles')
 await md.getByText('Cığır önizləməsi hazırdır.',{exact:true}).waitFor()
 await ms.scrollIntoViewIfNeeded()
 const mb=await ms.boundingBox()
 await mobile.touchscreen.tap(mb.x+mb.width*.5,mb.y+mb.height*.8)
 assert.equal(await md.locator('[data-coordinate=x]').count(),5)
 const mobilePreview=pending('terrain.path.preview',mobile);await md.getByRole('button',{name:'Əyri cığırı önizlə',exact:true}).click();const mr=await response(mobilePreview);assert.equal(mr.result.recipe.paths[0].length,5)
 await md.getByText('Cığır önizləməsi hazırdır.',{exact:true}).waitFor()
 assert.notEqual(mr.result.data,final.data)
 assert.ok(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await ms.evaluate(el=>el.scrollIntoView({block:'center'}))
 await mobile.screenshot({path:join(output,'az-mobile-control-points.png')})
 assert.deepEqual(me,[])
 await writeFile(join(output,'report.json'),JSON.stringify({desktop:true,actualDrag:true,coordinateWidth:true,multiBranch:true,liveReadonly:true,zipEqualsPreview:true,newCopy:true,pinnedReplay:true,projectUndo:true,sourceUntouched:true,mobileTouch:true,nativeProject:input,errors},null,2))
 console.log('Curve Path Studio native materials: pointer drag, branch, edit, undo, ZIP, saved + pinned copy, source parity, AZ390 touch passed')
} finally {await browser?.close();await server.stop()}
