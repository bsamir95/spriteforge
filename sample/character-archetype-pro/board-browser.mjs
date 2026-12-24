import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../scripts/test-server.js'
const [outArg,...pairs]=process.argv.slice(2),out=resolve(outArg);await mkdir(out,{recursive:true});assert.ok(pairs.length)
const server=await testServer(),call=async(tool,args)=>{const r=await(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})})).json();assert.ok(r.ok,r.error?.message);return r}
let browser;const result=[]
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
 for(const pair of pairs){
 const [label,file,id]=pair.split('|'),source=await readFile(file),projectId=(await call('project.import_file',{data:source.toString('base64')})).result.id,version=(await call('workspace.inspect',{projectId})).version
 const page=await browser.newPage({viewport:{width:1440,height:1040}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 try{
 await page.goto(server.url+'/?project='+projectId+'&asset='+id);await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id&&!!a.s.p),id)
 const b=async(k,root=page)=>root.getByRole('button',{name:await page.evaluate(async k=>(await import('/i18n.js')).t(k,{}),k),exact:true})
 await(await b('Animation')).click();await(await b('Animation preview board')).click()
 const dialog=page.getByRole('dialog');await dialog.locator('[name=tag]').selectOption('walk');await dialog.locator('[name=zoom]').selectOption('2')
 const seek=dialog.locator('[name=seek]');assert.equal(Number(await seek.getAttribute('max')),800);assert.equal(await dialog.locator('figure').count(),8)
 for(let i=0;i<8;i++){
 await seek.evaluate((n,v)=>{n.value=String(v);n.dispatchEvent(new Event('input',{bubbles:true}))},i*100)
 await page.waitForFunction(index=>[...document.querySelectorAll('dialog figure img')].every(im=>im.dataset.frame===String(index)&&im.complete&&im.naturalWidth===32),i+1)
 }
 await seek.evaluate(n=>{n.value='100';n.dispatchEvent(new Event('input',{bubbles:true}))})
 await page.waitForFunction(()=>[...document.querySelectorAll('dialog figure img')].every(im=>im.dataset.frame==='2'&&im.complete&&im.naturalWidth===32))
 await page.screenshot({path:join(out,label+'-board.png')});await(await b('Play preview',dialog)).click();await page.waitForFunction(()=>Number(document.querySelector('dialog [name=seek]').value)>400)
 await(await b('Pause preview',dialog)).click()
 assert.equal((await call('workspace.inspect',{projectId})).version,version);assert.deepEqual(errors,[])
 result.push({label,views:8,walkFramesPerView:8,seekAndActualPlayback:true,noWrites:true,noErrors:true})
 }finally{await page.close()}
 }
 await writeFile(join(out,'browser-proof.json'),JSON.stringify(result,null,2)+'\n');console.log(result)
}finally{await browser?.close();await server.stop()}
