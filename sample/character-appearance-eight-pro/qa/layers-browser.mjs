import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
const dir=resolve('sample/character-appearance-eight-pro/art'),out=resolve('sample/character-appearance-eight-pro/qa/browser');await mkdir(out,{recursive:true})
const master=JSON.parse(await readFile(join(dir,'master-proof.json'),'utf8'))
const server=await testServer(),call=async(tool,args)=>{const r=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})})).json();assert.ok(r.ok,r.error?.message);return r}
let browser;const report=[]
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
 for(const size of [16,32]){
 const file=await readFile(join(dir,master[size].projectFile)),projectId=(await call('project.import_file',{data:file.toString('base64')})).result.id,assetId=master[size].group.down
 const inspect=async()=>(await call('asset.inspect',{projectId,assetId})).result.asset,render=async()=>(await call('render.preview',{projectId,assetId})).result.data
 const page=await browser.newPage({viewport:{width:1440,height:1040}});const errors=[];page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.goto(server.url+'/?project='+projectId+'&asset='+assetId);await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&!!a.s.p),assetId)
 const original=await render()
 for(const name of ['Cap','Basket']){
 const l=(await inspect()).layers.find(l=>l.name===name);assert.equal(l.visible,true)
 const visible=page.locator('[data-do="visible:'+l.id+'"]');await visible.click()
 await page.waitForFunction(id=>!!document.querySelector('[data-layer="'+id+'"].hidden'),l.id)
 assert.equal((await inspect()).layers.find(x=>x.id===l.id).visible,false)
 assert.notEqual(await render(),original)
 await page.locator('[data-do="undo"]').first().click()
 await page.waitForFunction(id=>!document.querySelector('[data-layer="'+id+'"].hidden'),l.id)
 assert.equal((await inspect()).layers.find(x=>x.id===l.id).visible,true);assert.equal(await render(),original)
 }
 await page.screenshot({path:join(out,'layers-'+size+'.png')});assert.deepEqual(errors,[])
 report.push({size,capToggle:true,basketToggle:true,undoRestoresOriginalPixels:true})
 }finally{await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser?.close();await server.stop()}
