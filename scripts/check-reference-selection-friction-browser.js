import {showReferenceStudioAll} from './reference-studio-navigation.js'
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {PNG} from 'pngjs'
import {testServer} from './test-server.js'

// Deterministic UI path probe. No human time or preference is inferred.
const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_CHROMIUM||undefined,args:['--no-sandbox']})
const server=await testServer()
const page=await browser.newPage({viewport:{width:1280,height:900}})
let route, actions, requests
const report={}
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{
  if(!route||r.method()!=='POST'||!r.url().endsWith('/api/call'))return
  const tool=r.postDataJSON()?.tool
  if(['reference_part.preview','reference_part.select','selection.polygon','selection.create_mask'].includes(tool))requests.push(tool)
})
const b=(scope,name)=>scope.getByRole('button',{name,exact:true})
const wait=tool=>page.waitForResponse(r=>r.request().method()==='POST'&&r.request().postDataJSON()?.tool===tool)
const done=async(pending)=>{const r=await(await pending).json();assert.ok(r.ok,r.error?.message);return r}
async function click(scope,name){await b(scope,name).click();actions.push(name)}
async function studio(){
  await page.locator('#reference-studio-entry').click();await showReferenceStudioAll(page)
  actions.push('Open Reference Studio','All Reference Studio tools')
  return page.getByRole('dialog',{name:'Reference Studio'})
}
try{
  await page.goto(server.url)
  await b(page,'Start here').click();await b(page,'Start a blank project').click()
  const project=page.getByRole('dialog',{name:'New project'})
  await project.locator('[name=name]').fill('Same-mask UI path probe')
  const creating=wait('project.create')
  await b(project,'Create').click()
  const projectId=(await done(creating)).result.id
  await project.waitFor({state:'hidden'})
  const api=async(tool,args={})=>done(page.request.post(server.url+'/api/call',{data:{tool,args:{projectId,...args}}}))
  const original=new PNG({width:24,height:24}), gold=Buffer.alloc(24*24*4)
  for(let y=5;y<=13;y++)for(let x=4;x<=19;x++){
    original.data.set([142,99,58,255],(y*24+x)*4)
    if(x<=10)gold.fill(255,(y*24+x)*4,(y*24+x+1)*4)
  }
  for(let y=17;y<=20;y++)for(let x=4;x<=9;x++)original.data.set([62,108,156,255],(y*24+x)*4)
  const imp=wait('image.import')
  await page.locator('#import').setInputFiles({name:'Identical joined panels (UI control).png',mimeType:'image/png',buffer:PNG.sync.write(original)})
  const assetId=(await done(imp)).result.assetId
  await api('selection.create_mask',{assetId,mode:'rectangle',x:4,y:17,width:6,height:4})
  await api('protected_regions.save',{assetId,name:'Protect blue plaque'})
  const untouched=(await api('render.preview',{assetId})).result.data
  async function ready(){
    await page.waitForFunction(()=>{const c=document.querySelector('#canvas');return c?.dataset.url&&c.dataset.url===c.dataset.ready})
  }
  async function draw(points){
    await ready()
    const box=await page.locator('#canvas').boundingBox()
    const pos=([x,y])=>[box.x+(x+.18)*box.width/24,box.y+(y+.18)*box.height/24]
    await page.mouse.move(...pos(points[0]));await page.mouse.down()
    for(const p of points.slice(1))await page.mouse.move(...pos(p))
    await page.mouse.up()
  }
  for(const key of ['manual','guided']){
    await api('selection.create_mask',{assetId,mode:'clear'})
    await page.reload()
    actions=[];requests=[];route=key
    if(key==='manual'){
      await click(await studio(),'Freehand lasso')
      const p=wait('selection.polygon')
      await draw([[4,5],[11,5],[11,14],[4,14],[4,5]])
      await done(p);actions.push('Lasso drag/release')
    }else{
      await click(await studio(),'Suggest a sprite part')
      const panel=page.getByRole('dialog',{name:'Suggest a sprite part'})
      const image=panel.getByAltText('Source sprite; click a pixel to set the seed')
      const mode=panel.getByLabel('Guidance mode')
      const place=async(x,y,description)=>{
        const box=await image.boundingBox()
        await image.click({position:{x:(x+.5)*box.width/24,y:(y+.5)*box.height/24}})
        actions.push(description)
      }
      let p=wait('reference_part.preview')
      await place(6,9,'Mark wanted pixel');await done(p)
      await mode.selectOption('exclude');actions.push('Switch to unwanted mode')
      p=wait('reference_part.preview')
      await place(17,9,'Mark unwanted pixel')
      assert.equal((await done(p)).result.reason,'excluded-reachable')
      await mode.selectOption('boundary');actions.push('Switch to boundary mode')
      await place(13,4,'Place first boundary point');await place(13,14,'Place second boundary point')
      p=wait('reference_part.preview')
      await click(panel,'Preview suggested part')
      const review=await done(p);assert.equal(review.result.candidate.pixels,81)
      await panel.getByAltText('Suggested part overlay').waitFor()
      if(out)await panel.screenshot({path:join(out,'guided-before-cleanup.png')})
      p=wait('reference_part.select')
      await click(panel,'Use and refine selection');await done(p);await panel.waitFor({state:'hidden'})
      const still=(await api('render.preview',{assetId,selection:true})).result.data
      assert.equal(still,review.result.mask,'First writes the imperfect mask before cleanup')
      p=wait('selection.create_mask')
      await draw([[11,5],[12,13]]);await done(p);actions.push('Subtract rectangle drag/release')
    }
    route=null
    const final=(await api('render.preview',{assetId,selection:true})).result.data
    assert.deepEqual(PNG.sync.read(Buffer.from(final,'base64')).data,gold,key)
    assert.equal((await api('render.preview',{assetId})).result.data,untouched)
    assert.equal((await api('protected_regions.list',{assetId})).result.regions.length,1)
    report[key]={actions,requests,exact63Pixels:true}
  }
  assert.deepEqual(errors,[])
  if(out)await writeFile(join(out,'ui-path.json'),JSON.stringify({synthetic:true,note:'Scripted UI operations, not human time',...report},null,2)+'\n')
  console.log(JSON.stringify(report))
}finally{
  await page.close();await browser.close();await server.stop()
}
