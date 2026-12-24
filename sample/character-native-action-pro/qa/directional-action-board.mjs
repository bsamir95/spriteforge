// Real browser QA for an editable actor with partial direction coverage.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
import {testServer} from '../../../scripts/test-server.js'
import {clipOrder,clipSettings} from '../../../core/clips.js'
const [file,outArg]=process.argv.slice(2);assert.ok(file&&outArg)
const out=resolve(outArg);await mkdir(out,{recursive:true})
const bytes=await readFile(file),archive=JSON.parse(bytes),runProof=JSON.parse(await readFile('sample/character-native-action-pro/run/run-art-proof.json')),group=runProof.group
const assets=Object.fromEntries(Object.entries(group).map(([d,id])=>[d,archive.project.assets[id]]))
const tags=[...new Set(Object.values(assets).flatMap(a=>a.clips.map(c=>c.tag)))]
const missing='Clip unavailable in this direction',coverageLabel='Clip available in {available} of {total} directions'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});const report=[]
try{
 for(const width of [1440,390]){
  const server=await testServer(),az=width===390,page=await browser.newPage({viewport:{width,height:az?844:1024},hasTouch:az}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(45000)
  try{
   const call=async(tool,args)=>{const r=await(await page.request.post(server.url+'/api/call',{data:{tool,args}})).json();assert.ok(r.ok,r.error?.message);return r}
   const pid=(await call('project.import_file',{data:bytes.toString('base64')})).result.id
   if(az)await page.addInitScript(()=>localStorage.setItem('spriteforge.preferences',JSON.stringify({language:'az'})))
   await page.goto(server.url+'/?project='+pid+'&asset='+group.down);await page.locator('#project').waitFor();await page.waitForFunction(async ([project,id])=>{const a=await import('/app.js');return a.s.projectId===project&&a.s.id===id&&a.asset()?.id===id},[pid,group.down])
   await page.evaluate(async()=>{const a=await import('/app.js');if(a.s.mode!=='animation')await a.action('animation')})
   const t=(key,args={})=>page.evaluate(async([k,a])=>(await import('/i18n.js')).t(k,a),[key,args]);const query=(tool,args={})=>call(tool,{projectId:pid,...args})
   const before=(await query('workspace.inspect')).version,dialog=page.getByRole('dialog');const timeline=[]
   for(const [direction,id] of Object.entries(group)){
    await page.evaluate(async id=>{const a=await import('/app.js');if(a.s.ins!=='properties')document.querySelector('[data-do=properties]').click();const choice=document.querySelector('.direction-nav [data-do="open:'+id+'"]');assertChoice(choice);function assertChoice(v){if(!v)throw Error('direction unavailable')};choice.click()},id)
    await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),id)
    const options=await page.locator('#clip option').evaluateAll(xs=>xs.filter(x=>x.value).map(x=>({tag:x.value,label:x.textContent})))
    assert.deepEqual(options.map(o=>o.tag).sort(),assets[direction].clips.map(c=>c.tag).sort())
    if(az)for(const o of options){if(o.tag==='floor-pickup')assert.equal(o.label,'Yerdən götürmə');if(o.tag==='floor-putdown')assert.equal(o.label,'Yerə qoyma');if(o.tag==='plant')assert.equal(o.label,'Əkmə');if(o.tag==='harvest')assert.equal(o.label,'Məhsul yığımı');if(o.tag==='fish-cast')assert.equal(o.label,'Qarmağı atma');if(o.tag==='chop')assert.equal(o.label,'Odun doğrama')}
    timeline.push({direction,tags:options.map(o=>o.tag)})
   }
   await page.evaluate(id=>import('/app.js').then(a=>a.action('open:'+id)),group.down);await page.waitForFunction(id=>import('/app.js').then(a=>a.s.id===id),group.down)
   await page.locator('#dock [data-do=directionBoard]').click();await dialog.waitFor();const coverage=dialog.locator('[data-board-coverage]'),reportTags=[];const boardDirs=await page.evaluate(()=>import('/app.js').then(a=>a.directionEntries(a.asset()).map(x=>x[0])))
   assert.equal(boardDirs.length,8)
   for(const tag of tags){
    await dialog.locator('[name=tag]').selectOption(tag)
    const expected=boardDirs.map(d=>{const a=assets[d],order=clipOrder(a,tag);return {d,order,duration:order.reduce((s,i)=>s+a.frames[i].duration,0),repeat:clipSettings(a,tag)?.loop!==false}})
    const available=expected.filter(v=>v.order.length).length,max=Math.max(...expected.map(v=>v.duration),1)
    assert.equal(await coverage.isVisible(),available!==8)
    if(available!==8)assert.equal(await coverage.textContent(),await t(coverageLabel,{available,total:8}))
    assert.equal(Number(await dialog.locator('[name=seek]').getAttribute('max')),max)
    let checks=0
    for(const time of [0,Math.floor(max/2),max]){
     await dialog.locator('[name=seek]').evaluate((el,n)=>{el.value=String(n);el.dispatchEvent(new Event('input',{bubbles:true}))},time)
     const seen=await dialog.locator('figure').evaluateAll(xs=>xs.map(x=>({hidden:x.querySelector('img').hidden,index:Number(x.querySelector('img').dataset.frame),caption:x.querySelector('p[data-frame]').textContent})))
     for(const [i,v]of expected.entries()){
      const a=assets[v.d];if(!v.order.length){assert.equal(seen[i].hidden,true);assert.equal(seen[i].caption,await t(missing));continue}
      assert.equal(seen[i].hidden,false);const local=v.repeat?time%v.duration:Math.min(time,v.duration-1);let elapsed=0;const target=v.order.find(j=>(elapsed+=a.frames[j].duration)>local)??v.order.at(-1);assert.equal(seen[i].index,target,tag+' '+v.d+' '+time);checks++
     }
    }
    await dialog.locator('figure img:not([hidden])').evaluateAll(xs=>Promise.all(xs.map(x=>x.decode())))
    if(['floor-pickup','dig','water','plant','harvest','fish-cast','chop'].includes(tag)){await dialog.locator('[name=seek]').evaluate(el=>{el.value=String(Math.floor(Number(el.max)/2));el.dispatchEvent(new Event('input',{bubbles:true}))});await page.screenshot({path:join(out,(tag==='floor-pickup'?'partial-pickup':tag)+'-'+width+'.png')})}
    reportTags.push({tag,available,missing:8-available,threeTimeSamples:true,renderChecks:checks})
   }
   // Full clip playback and partial non-loop completion are both real browser controls.
   for(const tag of ['walk','floor-pickup',...tags.filter(t=>['plant','harvest','fish-cast','chop'].includes(t))]){
    await dialog.locator('[name=tag]').selectOption(tag);await dialog.locator('[name=rate]').selectOption('4');const play=dialog.locator('[data-board-play]');await play.click();await page.waitForFunction(()=>Number(document.querySelector('[data-board-time]').textContent.split(' / ')[0])>0)
    if(tag!=='walk'){await page.waitForFunction(()=>document.querySelector('[data-board-play]').getAttribute('aria-pressed')==='false');assert.equal(Number(await dialog.locator('[name=seek]').inputValue()),Number(await dialog.locator('[name=seek]').getAttribute('max')))}else{await play.click();assert.equal(await play.getAttribute('aria-pressed'),'false')}
   }
   await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal((await query('workspace.inspect')).version,before);assert.deepEqual(errors,[])
   report.push({width,locale:az?'az':'en',timeline,tags:reportTags,partialOneShotPlayback:true,fullLoopPlayback:true,readOnly:true,errors})
  }finally{await page.close();await server.stop()}
 }
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS desktop/mobile directional coverage, labels, exact native frames and read-only playback')
}finally{await browser.close()}
