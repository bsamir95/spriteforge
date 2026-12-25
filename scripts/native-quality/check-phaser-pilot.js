import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname} from 'node:path'
import {once} from 'node:events'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
const [beforeZip,afterZip,target,mode]=process.argv.slice(2)
assert.ok(beforeZip&&afterZip&&target&&[undefined,'--decorative-additions'].includes(mode))
const decorations=mode==='--decorative-additions'
const out=resolve(target)
await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(tmpdir(),'sf-native-quality-phaser-'))
let browser
const results={}
try{
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/usr/bin/chromium',headless:true,args:['--no-sandbox']})
 for(const [name,path] of [['before',beforeZip],['after',afterZip]]){
  const root=join(temp,name);await mkdir(root)
  const zip=unzipSync(await readFile(path))
  for(const [n,d] of Object.entries(zip)){if(n.endsWith('/'))continue;assert.ok(!n.startsWith('/')&&!n.split('/').includes('..'));const file=join(root,n);await mkdir(dirname(file),{recursive:true});await writeFile(file,d)}
  const manifest=JSON.parse(Buffer.from(zip['assets/scene.json']))
  const server=spawn(process.execPath,[join(root,'serve.mjs')],{cwd:root,stdio:['ignore','pipe','pipe']})
  let page
  try{
   const [chunk]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
   const address=chunk.toString().trim();assert.match(address,/^http:\/\/127\.0\.0\.1:\d+\/$/)
   page=await browser.newPage({viewport:{width:800,height:647},deviceScaleFactor:1})
   const errors=[]; page.on('pageerror',e=>errors.push(e.message))
   await page.route('**/*',route=>route.request().url().startsWith(address)?route.continue():route.abort())
   await page.goto(address+'?proof=1');await page.waitForFunction(()=>!!window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
   assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
   const state=async()=>page.evaluate(()=>window.spriteforgeProof.sample())
   const s=await state();assert.ok(s.tilemap&&s.physics);assert.equal(s.version,'4.0.0')
   assert.deepEqual(s.world,[manifest.width,manifest.height])
   assert.deepEqual(s.props,manifest.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:p.anchor?[p.anchor[0]/p.width,p.anchor[1]/p.height]:[.5,1]})))
   assert.deepEqual([s.x,s.y],manifest.spawn.map(n=>n*manifest.tileSize+manifest.tileSize/2))
   await page.locator('canvas').focus();await page.screenshot({path:join(out,name+'-runtime.png')})
   await page.keyboard.down('ArrowRight');await page.waitForTimeout(700);await page.keyboard.up('ArrowRight');await page.waitForTimeout(100)
   const end=await state();assert.equal(errors.length,0,errors.join('\n'))
   const dx=end.x-s.x
   results[name]={manifest,initial:s,motion:{dx,dy:end.y-s.y,clip:end.player?.clip,facing:end.player?.facing},errors}
  }finally{if(page)await page.close();server.kill();if(server.exitCode===null)await once(server,'exit')}
 }
 for(const k of ['world','cells','blocks','field'])assert.deepEqual(results.before.initial[k],results.after.initial[k],k+' changed')
 if(decorations){
  const n=results.before.initial.props.length
  assert.ok(results.after.initial.props.length>n)
  assert.deepEqual(results.after.initial.props.slice(0,n),results.before.initial.props)
  for(const p of results.after.manifest.props.slice(n))assert.ok(!p.collision&&(!p.collisionFootprints||!p.collisionFootprints.length),'decorative prop must not change collision')
 }else assert.deepEqual(results.before.initial.props,results.after.initial.props,'props changed')
 assert.equal(results.before.motion.dx>0,results.after.motion.dx>0,'movement behavior changed')
 assert.ok(Math.abs(results.before.motion.dx-results.after.motion.dx)<3,'movement difference exceeds browser timing tolerance')
 const report={engine:'Phaser 4.0.0',before:{motion:results.before.motion,props:results.before.initial.props.length,totalCells:results.before.initial.cells.length},after:{motion:results.after.motion,props:results.after.initial.props.length,totalCells:results.after.initial.cells.length},...(decorations?{sameTerrainCollisionAndOriginalProps:true,decorativeProps:results.after.initial.props.length-results.before.initial.props.length}:{sameTerrainCollisionAndProps:true}),realBrowser:true,errors:0,scope:'Actual exported scene startup + right-key movement parity; not comprehensive gameplay.'}
 await writeFile(join(out,'phaser-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{await browser?.close();await rm(temp,{recursive:true,force:true})}
