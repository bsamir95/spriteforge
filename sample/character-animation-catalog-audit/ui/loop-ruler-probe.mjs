import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {testServer} from '../../../scripts/test-server.js'
const out=resolve(process.argv.slice(2).find(a=>!a.startsWith('--'))??'sample/character-animation-catalog-audit/ui/evidence');await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'sf-loop-probe-')),server=await testServer(join(temp,'loop.sqlite')),browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']})
try{
 const page=await browser.newPage({viewport:{width:1440,height:1024}});page.setDefaultTimeout(30000)
 const src=await readFile('sample/character-stylized-walk-pro/art/styled-walk.spriteforge'),proof=JSON.parse(await readFile('sample/character-stylized-walk-pro/art/walk-art-proof.json','utf8'))
 await page.goto(server.url);await page.waitForFunction(()=>import('/app.js').then(a=>!!a.s.p))
 await page.locator('#project').click();await page.getByRole('button',{name:'Open editable project',exact:true}).click()
 const dialog=page.getByRole('dialog');await dialog.locator('[name=projectFile]').setInputFiles({name:'styled-walk.spriteforge',mimeType:'application/json',buffer:src})
 const p=page.waitForResponse(r=>r.url().endsWith('/api/call')&&r.request().postDataJSON()?.tool==='project.import_file');await dialog.getByRole('button',{name:'Open project',exact:true}).click();const r=await(await p).json();assert.ok(r.ok)
 await dialog.waitFor({state:'hidden'});await page.waitForFunction(id=>import('/app.js').then(a=>a.s.projectId===id),r.result.id)
 await page.evaluate(async id=>{const a=await import('/app.js');await a.action('open:'+id);await a.action('animation')},proof.group.down)
 await page.locator('#dock [data-do=directionBoard]').click();await dialog.locator('[name=tag]').selectOption('walk')
 await dialog.locator('[name=rate]').selectOption('4');await dialog.locator('[data-board-play]').click()
 const samples=await page.evaluate(async()=>{const form=document.querySelector('dialog form'),seek=form.elements.seek,img=form.querySelector('figure img'),clock=form.querySelector('[data-board-time]'),samples=[]
  for(let i=0;i<18;i++){await new Promise(r=>setTimeout(r,75));samples.push({ruler:Number(seek.value),max:Number(seek.max),caption:clock.textContent,frame:Number(img.dataset.frame),playing:form.querySelector('[data-board-play]').getAttribute('aria-pressed')})}return samples})
 await dialog.locator('[data-board-play]').click()
 const pinned=samples.filter(s=>s.ruler===s.max&&s.playing==='true'),distinct=new Set(pinned.map(s=>s.frame))
 if(process.argv.includes('--expect-bug')){
  assert.ok(pinned.length>2&&distinct.size>1,'Expected existing ruler bug did not reproduce')
  await writeFile(join(out,'loop-ruler-probe.json'),JSON.stringify({confirmed:true,description:'Loop preview cards continue changing native frame while seek ruler remains at end; cueing the current phase is misleading after first cycle.',pinnedSamples:pinned.length,distinctPinnedFrames:[...distinct],samples},null,2))
  await page.screenshot({path:join(out,'loop-ruler-probe.png')})
 }else{
  assert.equal(pinned.length,0);assert.ok(new Set(samples.map(s=>s.frame)).size>1)
  assert.ok(samples.every(s=>s.ruler>=0&&s.ruler<s.max&&s.frame===Math.floor(s.ruler/100)+1),'Ruler and actual frame phase diverged')
  const wraps=samples.slice(1).filter((v,i)=>v.ruler<samples[i].ruler).length;assert.ok(wraps>=2)
  // Exact manual seek at duration stays 800/800; loop card naturally wraps to first frame.
  await dialog.locator('[name=seek]').evaluate(el=>{el.value=el.max;el.dispatchEvent(new Event('input',{bubbles:true}))})
  const manual=await page.evaluate(()=>{const form=document.querySelector('dialog form');return {ruler:Number(form.elements.seek.value),max:Number(form.elements.seek.max),frame:Number(form.querySelector('figure img').dataset.frame)}})
  assert.deepEqual(manual,{ruler:800,max:800,frame:1})
  await writeFile(join(out,'loop-ruler-fixed-proof.json'),JSON.stringify({fixed:true,pinnedSamples:0,wraps,samples,manualExactEnd:manual},null,2))
  await page.screenshot({path:join(out,'loop-ruler-fixed.png')})
  console.log('Synchronized loop ruler tracks real phase:',samples.length,'samples,',wraps,'wraps, exact manual end retained')
 }
}finally{await browser.close();await server.stop();await rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:50})}
