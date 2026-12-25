// Focused actual static seasonal scene proof; general representative fixture
// checker expects a path endpoint and solid prop not present in this scene.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises'
import {join,dirname,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {scenePhaserProjectFiles} from '../../core/scene-phaser-project.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const [input,out]=process.argv.slice(2),work=await mkdtemp(join(tmpdir(),'sf-seasonal-browser-'))
await mkdir(out,{recursive:true});let browser,server,stopServer
try{
 const f=unzipSync(await readFile(input)),m=JSON.parse(Buffer.from(f['assets/scene.json'])),map=JSON.parse(Buffer.from(f['assets/map.json'])),tileset=JSON.parse(Buffer.from(f['assets/tileset.json']))
 const assets=Object.fromEntries(Object.entries(f).filter(([k])=>k.startsWith('assets/')).map(([k,v])=>[k.slice(7),v]))
 const expected=scenePhaserProjectFiles({manifest:m,map,tileset,atlas:assets['atlas.png'],props:assets,playerFrames:assets,playerAudio:assets})
 assert.deepEqual(Object.keys(f).sort(),Object.keys(expected).sort());for(const [n,v]of Object.entries(expected))assert.deepEqual(Buffer.from(f[n]),Buffer.from(v),n)
 for(const [n,v]of Object.entries(f)){const p=join(work,n);await mkdir(dirname(p),{recursive:true});await writeFile(p,v)}
 server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const timer=setTimeout(()=>rej(Error('local preview startup')),10000);server.stdout.once('data',b=>{clearTimeout(timer);res(String(b).trim())});server.once('error',rej)})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:647},deviceScaleFactor:1}),errors=[],requests=[]
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>requests.push(r.url()));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const s=await page.evaluate(()=>window.spriteforgeProof.sample()),slots=new Map(tileset.tiles.map(({id,col,row})=>[id,row*tileset.columns+col]))
 assert.equal(s.version,'4.0.0');assert.ok(s.tilemap&&s.physics);assert.deepEqual(s.cells,map.cells.map(id=>slots.get(id)));assert.deepEqual(s.world,[m.width,m.height]);assert.deepEqual(s.props,m.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:p.anchor?[p.anchor[0]/p.width,p.anchor[1]/p.height]:[.5,1]})));assert.deepEqual(s.blocks,m.blocked.map(([x,y],i)=>({key:'tile-'+i,x:x*32,y:y*32,w:32,h:32})))
 assert.deepEqual(errors,[]);assert.ok(requests.every(r=>r.startsWith(url)));await page.locator('canvas').screenshot({path:join(out,'autumn-phaser-actual.png')})
 const proof={scope:'Actual production Phaser browser startup; tile mapping, prop anchors/depth, all blocked cells and source ZIP template equality. Not seasonal time/calendar or path-edit fixture.',engine:s.version,actual:true,world:s.world,cells:s.cells.length,props:s.props.length,blocked:s.blocks.length,errors:0,remoteRequests:0}
 await writeFile(join(out,'phaser-focused-proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
}finally{await cleanupSceneProof({browser,stopServer,work})}
