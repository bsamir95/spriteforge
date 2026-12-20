import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { testServer } from './test-server.js'

// All artwork is drawn through the product's Vector paths form on an empty canvas.
const outline = [
  ['#8b6c59','M4 37 L12 33 H24 L30 36 L23 40 H8 Z'],
  ['#493a32','M9 38 V11 L11 6 H28 L31 9 V12 H15 V38 Z'],
  ['#af8c62','M10 37 V12 L12 8 H26 L28 9 H14 L12 12 V37 Z'],
  ['#655047','M21 11 H24 V17 H21 Z'],
  ['#493a32','M21 15 H24 L27 18 L29 25 L32 28 V30 H13 V28 L16 25 L18 18 Z'],
  ['#d09a64','M21 16 H24 L26 19 L28 26 L30 28 H15 L17 26 L19 19 Z'],
  ['#ede0b4','M21 17 H23 L21 20 L19 26 H17 L19 20 Z'],
  ['#96704c','M15 28 H30 V30 H15 Z M21 30 H25 L24 33 H22 Z'],
  ['#589783','M27 8 H29 L30 11 L28 12 L26 10 Z M10 31 H14 V34 H10 Z'],
].map(([fill,d])=>({fill,d,stroke:'none'}))
const cli=process.argv.slice(2)
const drawnWithClicks=cli.includes('--click-draw')
const args=cli.filter(v=>!v.startsWith('--'))
function polygonPoints(path) {
  const points=[]
  let x=0,y=0
  for(const [,command,a,b] of path.matchAll(/([MLHV])(-?\d+)(?: (-?\d+))?/g)){
    if(command!=='V')x=Number(a)
    if(command==='V')y=Number(a)
    else if(command!=='H')y=Number(b)
    points.push([x,y])
  }
  return points
}
const expectedContours=outline.map(({d})=>drawnWithClicks?
  'M'+polygonPoints(d).map(p=>p.join(' ')).join(' L')+' Z':d)
const input=resolve(args[0]??'output/atlas-night/tackle-rack/caspian-market.spriteforge')
const output=resolve(args[1]??'output/atlas-blank-canvas')
await mkdir(output,{recursive:true})
const server=await testServer()
let browser
try {
  browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined})
  const page=await browser.newPage({viewport:{width:1440,height:950}})
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const b=name=>page.getByRole('button',{name,exact:true})
  const d=page.getByRole('dialog')
  const waitTool=tool=>page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool===tool)
  const pageProjectId=()=>page.evaluate(async()=> (await import('/app.js')).s.projectId)
  const api=async (tool,args={})=>{
    const projectId=await pageProjectId()
    const r=await (await page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}})).json()
    assert.ok(r.ok,tool+': '+r.error?.message)
    return r.result
  }
  const action=async (tool,fn)=>{
    const [response]=await Promise.all([waitTool(tool),fn()])
    const data=await response.json()
    assert.ok(data.ok,tool+': '+data.error?.message)
    return data.result
  }
  const dl=async (name,file)=>{
    const [download]=await Promise.all([page.waitForEvent('download'),b(name).click()])
    await download.saveAs(join(output,file))
    return readFile(join(output,file))
  }
  await page.goto(server.url)
  await page.locator('#project').click()
  await b('Open editable project').click()
  await d.locator('input[name=projectFile]').setInputFiles(input)
  await b('Open project').click()
  await d.waitFor({state:'hidden'})
  await page.locator('#project').getByText('Caspian Fish Market',{exact:true}).waitFor()

  await b('New asset').click()
  await b('New canvas').click()
  await d.getByLabel('Asset name').fill('Quay Bell · source')
  await d.locator('input[name=width]').fill('36')
  await d.locator('input[name=height]').fill('42')
  const {assetId:source}=await action('asset.create',()=>d.getByRole('button',{name:'Create',exact:true}).click())
  await d.waitFor({state:'hidden'})
  const empty=Buffer.from((await api('canvas.read_region',{assetId:source,x:0,y:0,width:36,height:42})).rgba,'base64')
  assert.ok(empty.every((v,i)=>i%4!==3||!v),'Canvas was not blank')

  await b('Layer actions').click()
  if(drawnWithClicks){
    await b('Draw vector shape').click()
    const board=d.getByRole('group',{name:'Vector drawing canvas'})
    const click=async ([x,y])=>{
      const [left,top]=await board.evaluate((svg,[x,y])=>{
        const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM())
        return [p.x,p.y]
      },[x,y])
      await page.mouse.click(left,top)
    }
    const checkpoint=await api('workspace.inspect')
    // Exercise keyboard placement, point undo, and discard before drawing.
    await board.press('Enter')
    await board.press('ArrowRight')
    await board.press('Enter')
    await b('Undo point or shape').click()
    assert.ok(await b('Save vector layer').isDisabled())
    await b('Discard unfinished shape').click()
    assert.match(await d.locator('#sketch-status').innerText(),/^0 closed · 0 points/)
    for(const [i,{d:geometry,fill}] of outline.entries()){
      await d.locator('input[name=sketchFill]').fill(fill)
      const points=polygonPoints(geometry)
      assert.ok(points.length>=3)
      for(const point of points) await click(point)
      if(i===0) await click(points[0])
      else await b('Close shape').click()
      assert.match(await d.locator('#sketch-status').innerText(),new RegExp('^'+(i+1)+' closed · 0 points'))
    }
    assert.equal((await api('workspace.inspect')).head,checkpoint.head)
    await action('vector.draw',()=>b('Save vector layer').click())
    await d.waitFor({state:'hidden'})
  } else {
    await b('Vector paths').click()
    await d.locator('textarea[name=paths]').fill(JSON.stringify(outline,null,2))
    await action('vector.draw',()=>b('Apply paths').click())
    await d.waitFor({state:'hidden'})
  }
  const original=(await api('export.asset',{assetId:source})).data
  await b('Layer actions').click()
  await b('Link styles from this drawing').click()
  await d.getByLabel('Asset name').fill('Quay Bell')
  const {assetId:linked}=await action('style_family.adopt',()=>b('Create linked styles').click())
  await d.waitFor({state:'hidden'})
  const inspected=await api('style_family.inspect',{assetId:linked})
  assert.deepEqual(inspected.layers.flatMap(l=>l.paths.map(p=>p.d)),expectedContours)
  await b('Properties').click()
  await b('Style Family').click()
  const views=d.locator('#family-previews img')
  await views.first().waitFor()
  const previousViews=await views.evaluateAll(images=>images.map(img=>img.src))
  for(const id of ['shape-1-2','shape-1-5']){
    await d.getByLabel('Layer and shape',{exact:true}).selectOption(id)
    await d.getByLabel('Color role',{exact:true}).selectOption('foliageShade')
    await action('style_family.edit',()=>b('Apply shape edit').click())
    await d.getByText('Shape updated in every style.',{exact:true}).waitFor()
  }
  const latest=(await api('style_family.inspect',{assetId:linked})).layers[0].paths
  assert.equal(latest[1].role,'foliageShade')
  assert.equal(latest[4].role,'foliageShade')
  await b('Close').click()
  assert.equal((await api('export.asset',{assetId:source})).data,original)
  const styles=await Promise.all(['flat','cartoon','wash','ink','neon'].map(style=>api('style_family.preview',{assetId:linked,style})))
  assert.equal(new Set(styles.map(x=>x.data)).size,5)
  assert.ok(styles.every((v,i)=>'data:image/png;base64,'+v.data!==previousViews[i]))
  await writeFile(join(output,'Quay-Bell.png'),Buffer.from(styles[1].data,'base64'))

  await b('Environment').click()
  await b('Scene Editor').click()
  await d.getByText('Scene preview ready.',{exact:true}).waitFor()
  await d.getByLabel('Saved scene').selectOption({label:'Caspian Fish Market'})
  const before=await action('scene.stage.preview',()=>b('Open saved scene').click())
  const sourceCount=before.scene.props.length
  await d.getByLabel('Library prop',{exact:true}).selectOption({label:'Quay Bell'})
  await d.getByLabel('Scene tool',{exact:true}).selectOption('place')
  const placed=await action('scene.stage.preview',()=>d.locator('[data-stage-cell="3,4"]').click())
  assert.equal(placed.scene.props.length,sourceCount+1)
  assert.equal(placed.scene.props.at(-1).assetId,linked)
  assert.deepEqual(placed.scene.blocked,before.scene.blocked)
  await b('Compare linked styles on map').click()
  await b('Use Cartoon in this scene').click()
  await page.waitForFunction(()=>!document.querySelector('[data-stage="export"]').disabled)
  assert.equal(await d.getByLabel('Scene style',{exact:true}).inputValue(),'cartoon')
  const expected=(await d.locator('#stage-board img').getAttribute('src')).split(',')[1]
  await writeFile(join(output,'Quay-Bell-in-Market-1x.png'),Buffer.from(expected,'base64'))
  const zip=unzipSync(await dl('Download Godot scene ZIP','Quay-Bell-Godot.zip'))
  const manifest=JSON.parse(Buffer.from(zip['scene.json']))
  assert.equal(manifest.style,'cartoon')
  assert.equal(Buffer.from(zip['preview.png']).toString('base64'),expected)
  assert.equal(Buffer.from(zip[manifest.props.at(-1).image]).toString('base64'),styles[1].data)
  assert.deepEqual(manifest.blocked,before.scene.blocked)
  await d.locator('input[name=stageName]').fill('Caspian Fish Market · Quay Bell')
  const saved=await action('scene.stage.save',()=>b('Save scene').click())
  await d.getByText('Scene saved to Asset Library.',{exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await d.waitFor({state:'hidden'})
  await page.locator('#project').click()
  await dl('Save editable project','Quay-Bell.spriteforge')
  await page.locator('#project').click()
  await b('Open editable project').click()
  await d.locator('input[name=projectFile]').setInputFiles(join(output,'Quay-Bell.spriteforge'))
  await b('Open project').click()
  await d.waitFor({state:'hidden'})
  const reopened=await api('scene.stage.preview',{assetId:saved.assetId})
  assert.equal(reopened.data,expected)
  assert.equal((await api('export.asset',{assetId:source})).data,original)
  assert.deepEqual(errors,[])
  console.log('Chromium: empty canvas → '+(drawnWithClicks?'mouse-drawn vector contours':'authored vector contours')+' → linked styles → actual map placement → matched Godot ZIP → editable project reopened unchanged.')
} finally {
  await browser?.close()
  await server.stop()
}
