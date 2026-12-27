// Verify production Godot and Phaser, same intact and broken tree root collider.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn,spawnSync} from 'node:child_process'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {decode} from '../../core/raster.js'
import {scenePhaserProjectFiles} from '../../core/scene-phaser-project.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/native-tree-lifecycle'),work=await mkdtemp(join(tmpdir(),'sf-tree-lifecycle-'))
const index=4,results={},mode=process.env.SF_TREE_RUNTIME??'both'
assert.ok(['both','godot','phaser'].includes(mode),'Choose both, godot or phaser')
const doGodot=mode!=='phaser',doPhaser=mode!=='godot'
let browser
async function unpack(data,dir){const files=unzipSync(data);for(const [n,b] of Object.entries(files)){const target=join(dir,n);await mkdir(dirname(target),{recursive:true});await writeFile(target,b)}return files}
try{
 if(doPhaser)browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']})
 for(const state of ['summer','broken']){
  const gdir=join(work,state,'godot'),pdir=join(work,state,'phaser')
  const gf=await unpack(await readFile(join(out,state+'-godot.zip')),gdir),pf=await unpack(await readFile(join(out,state+'-phaser.zip')),pdir)
  const manifest=JSON.parse(Buffer.from(gf['scene.json'])),p=manifest.props[index]
  assert.deepEqual(manifest,JSON.parse(Buffer.from(pf['assets/scene.json'])))
  const asset=decode(Buffer.from(gf[p.image]));assert.deepEqual(asset.data,decode(Buffer.from(await readFile(join(out,state+'.png')))).data)
  const pfiles=Object.fromEntries(Object.entries(pf).filter(([name])=>name.startsWith('assets/')).map(([name,data])=>[name.slice(7),data]))
  const templates=scenePhaserProjectFiles({manifest,tileset:JSON.parse(Buffer.from(gf['tileset.json'])),map:JSON.parse(Buffer.from(gf['map.json'])),atlas:Buffer.from(gf['atlas.png']),props:pfiles})
  assert.deepEqual(Object.keys(templates).sort(),Object.keys(pf).sort())
  for(const [name,b] of Object.entries(templates))assert.deepEqual(Buffer.from(b),Buffer.from(pf[name]))
  const godot=process.env.GODOT??'godot',env={...process.env,XDG_DATA_HOME:gdir,XDG_CACHE_HOME:gdir,XDG_CONFIG_HOME:gdir}
  const runGodot=args=>{const q=spawnSync(godot,['--headless','--path',gdir,...args],{encoding:'utf8',timeout:60000,env});assert.equal(q.status,0,q.stdout+'\n'+q.stderr);return q.stdout+'\n'+q.stderr}
  results[state]={}
  if(doGodot){
   runGodot(['--editor','--import'])
   const g=runGodot(['--','--verify']);assert.match(g,/CharacterBody2D walked|CharacterBody2D walks/)
   await writeFile(join(out,state+'-godot.log'),g)
   results[state].godot=g.trim()
  }
  if(!doPhaser)continue
  const server=spawn(process.execPath,['serve.mjs'],{cwd:pdir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']}),stopServer=watchProofServer(server)
  let page
  try{
   const url=await new Promise((resolve,reject)=>{let timer=setTimeout(()=>reject(Error('Phaser local server timeout')),5000);server.once('error',reject);server.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).trim())})})
   page=await browser.newPage({viewport:{width:800,height:645},deviceScaleFactor:1});const requests=new Set(),errors=[]
   page.on('request',r=>requests.add(r.url()));page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
   await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
   assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
   const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
   const initial=await sample();assert.equal(initial.version,'4.0.0')
   const tree=initial.props[index],hit=initial.blocks.find(b=>b.key==='prop-'+index)
   assert.deepEqual([tree.x,tree.y,tree.depth],[p.x,p.y,p.y])
   assert.deepEqual(tree.origin,[p.anchor[0]/p.width,p.anchor[1]/p.height])
   assert.deepEqual(hit,{key:'prop-'+index,x:p.x-p.collision.width/2,y:p.y-p.collision.height/2,w:p.collision.width,h:p.collision.height})
   // Real framebuffer crop at the target placement. The default player starts
   // ~59px north; explicitly park elsewhere before capture if needed.
   await page.evaluate(()=>window.spriteforgeProof.place(200,180,true));await page.waitForTimeout(100)
   const buf=Buffer.from(await page.locator('canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64'), actual=decode(buf)
   const expected=decode(Buffer.from(await readFile(join(out,state+'-scene.png'))))
   let nativeChecks=0,sourceOpaqueChecks=0,diffs=0
   for(let y=0;y<asset.h;y++)for(let x=0;x<asset.w;x++){
     const i=(y*asset.w+x)*4,k=((p.y-p.anchor[1]+y)*actual.w+p.x-p.anchor[0]+x)*4
     if(actual.data.readUInt32BE(k)!==expected.data.readUInt32BE(k))diffs++
     nativeChecks++;if(asset.data[i+3])sourceOpaqueChecks++
   }
   assert.equal(diffs,0,'Native actual tree crop differs from saved scene')
   await writeFile(join(out,state+'-phaser-native.png'),buf)
   // Approach horizontally from left and collide with retained physical root.
   // Body radius 5px; test spawn reset only, subsequent keyboard motion real.
   await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,false),[p.x-24,p.y])
   await page.locator('canvas').focus()
   await page.keyboard.down('ArrowRight');await page.waitForTimeout(550);await page.keyboard.up('ArrowRight');await page.waitForTimeout(50)
   const at=await sample()
   assert.ok(at.contacts.includes('prop-'+index),'Live body did not collide with state root')
   assert.ok(Math.abs(at.x-(p.x-p.collision.width/2-5))<1.1)
   assert.ok(at.x>p.x-22)
   assert.deepEqual(errors,[]);assert.ok([...requests].every(u=>u.startsWith(url)))
   results[state].phaser={version:initial.version,sourceOpaqueChecks,nativeCropChecks:nativeChecks,actualCropDifferences:diffs,rootCollision:true,stop:[at.x,at.y],hit,origin:tree.origin,depth:tree.depth,allRequestsLocal:true,errors}
  }finally{await page?.close();await stopServer()}
 }
 if(doPhaser){
  assert.deepEqual(results.summer.phaser.hit,results.broken.phaser.hit)
  assert.deepEqual(results.summer.phaser.origin,results.broken.phaser.origin)
  assert.deepEqual(results.summer.phaser.stop,results.broken.phaser.stop)
 }
 const file=mode==='both'?'runtime-proof.json':'runtime-'+mode+'-proof.json'
 await writeFile(join(out,file),JSON.stringify({results,mode,scope:'Actual native static summer and broken tree scenes, same collision and anchor; other seasons export+QA only'},null,2)+'\n')
 console.log(JSON.stringify(results))
}finally{await cleanupSceneProof({browser,work})}
