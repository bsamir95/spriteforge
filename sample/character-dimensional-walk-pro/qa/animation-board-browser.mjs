import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
const out=resolve(process.argv[2]??'/tmp/sf-dimensional-walk-ui')
await mkdir(out,{recursive:true})
const fixture=process.env.SF_SHORT_WALK==='1'?'../art/short-step/':'../art/',source=await readFile(new URL(fixture+'styled-walk.spriteforge',import.meta.url)),proof=JSON.parse(await readFile(new URL(fixture+'walk-art-proof.json',import.meta.url),'utf8'))
const server=await testServer(),call=async(tool,args)=>{const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})});const r=await response.json();assert.ok(r.ok,r.error?.message);return r}
const report=[];let browser
try{
 const projectId=(await call('project.import_file',{data:source.toString('base64')})).result.id,version=(await call('workspace.inspect',{projectId})).version
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
 for(const width of [1440,390]){
  const page=await browser.newPage({viewport:{width,height:width===390?844:1040},hasTouch:width===390})
  try{
   const errors=[];page.on('pageerror',e=>errors.push(e.message));if(width===390)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url+'/?project='+projectId+'&asset='+proof.group.down)
   await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&!!a.s.p),proof.group.down)
   const t=(k,args={})=>page.evaluate(async([k,a])=>(await import('/i18n.js')).t(k,a),[k,args])
   const b=async(k,root=page)=>root.getByRole('button',{name:await t(k),exact:true})
   await (await b('Animation')).click();await(await b('Animation preview board')).click()
   const dialog=page.getByRole('dialog');await dialog.locator('[name=tag]').selectOption('walk');await dialog.locator('[name=zoom]').selectOption('2')
   const seek=dialog.locator('[name=seek]');assert.equal(Number(await seek.getAttribute('max')),800)
   assert.equal(await dialog.locator('figure').count(),4)
   for(let i=0;i<8;i++){
    await seek.evaluate((n,v)=>{n.value=String(v);n.dispatchEvent(new Event('input',{bubbles:true}))},i*100)
    await page.waitForFunction(index=>[...document.querySelectorAll('dialog figure img')].every(im=>im.dataset.frame===String(index)&&im.complete&&im.naturalWidth>0),i+1)
    assert.equal(await dialog.locator('figure img[data-frame="'+(i+1)+'"]').count(),4)
   }
   await seek.evaluate(n=>{n.value='100';n.dispatchEvent(new Event('input',{bubbles:true}))})
   await page.waitForFunction(()=>[...document.querySelectorAll('dialog figure img')].every(im=>im.complete&&im.naturalWidth===32))
   await page.screenshot({path:join(out,'animation-board-'+width+'.png')})
   await (await b('Play preview',dialog)).click()
   await page.waitForFunction(()=>Number(document.querySelector('dialog [name=seek]').value)>200)
   await(await b('Pause preview',dialog)).click()
   assert.equal(await dialog.evaluate(n=>n.scrollWidth>n.clientWidth+1),false)
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'})
   assert.equal((await call('workspace.inspect',{projectId})).version,version);assert.deepEqual(errors,[])
   report.push({width,locale:width===390?'az':'en',cardinal:4,walkFramesPerView:8,seekAndActualPlayback:true,nativeCanvas:[32,32],cycleMs:800,noWrites:true,noErrors:true})
  }finally{await page.close()}
 }
 await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await browser?.close();await server.stop()}
