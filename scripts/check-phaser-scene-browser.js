import assert from 'node:assert/strict'
import { spawn as launchServer } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'
import { cleanupSceneProof, watchProofServer } from './scene-proof-cleanup.js'
import { scenePhaserProjectFiles } from '../core/scene-phaser-project.js'

const args = process.argv.slice(2)
if (args.length < 2 || args.length > 3) {
  console.error('Usage: node scripts/check-phaser-scene-browser.js <production-phaser.zip> <output-dir> [reference-godot.zip]')
  process.exit(2)
}
const [source, output, reference] = args.map(arg => resolve(arg))
const raw = await readFile(source)
const unpacked = unzipSync(raw, { filter: ({ name }) =>
  ['README.md','index.html','game.js','serve.mjs','vendor/phaser.min.js','vendor/PHASER-LICENSE.md',
    'assets/scene.json','assets/map.json','assets/tileset.json','assets/atlas.png'].includes(name) ||
    /^assets[/]prop-[a-z0-9-]+[.]png$/i.test(name) || /^assets[/]player-[0-9]+[.](?:png|wav)$/.test(name),
})
const file = Object.fromEntries(Object.entries(unpacked).filter(([name])=>name.startsWith('assets/'))
  .map(([name, bytes])=>[name.slice(7),bytes]))
const manifest = JSON.parse(Buffer.from(file['scene.json']))
const tilemap = JSON.parse(Buffer.from(file['map.json']))
const tileset = JSON.parse(Buffer.from(file['tileset.json']))
const templates = scenePhaserProjectFiles({ manifest, map:tilemap, tileset, atlas:file['atlas.png'], props:file, playerFrames:file, playerAudio:file })
assert.deepEqual(Object.keys(unpacked).sort(),Object.keys(templates).sort())
for (const [name, bytes] of Object.entries(templates)) {
  // Only start the exact trusted official runtime shipped by production.
  assert.ok(Buffer.from(unpacked[name]).equals(Buffer.from(bytes)), 'Unexpected Phaser production ZIP entry: ' + name)
}
const work = await mkdtemp(join(tmpdir(), 'spriteforge-phaser-scene-'))
let stopServer, browser, proof, testError
try {
  await mkdir(join(work,'assets')); await mkdir(join(work,'vendor')); await mkdir(output,{recursive:true})
  for (const [name, bytes] of Object.entries(unpacked)) await writeFile(join(work,name),bytes)
  const server = launchServer(process.execPath,['serve.mjs'], { cwd:work, env: { ...process.env, PORT:'0' }, stdio:['ignore','pipe','inherit'] })
  stopServer = watchProofServer(server)
  const address = await new Promise((done,fail) => {
    const timeout = setTimeout(() => fail(new Error('Timed out starting isolated server')),5000)
    server.once('error',e => { clearTimeout(timeout); fail(e) })
    server.once('exit',code => { clearTimeout(timeout); fail(new Error('Preview server quit: ' + code)) })
    server.stdout.once('data',data => { clearTimeout(timeout); done(String(data).trim()) })
  })
  const executablePath = process.env.CHROMIUM || process.env.SPRITEFORGE_BROWSER_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({ executablePath, headless:true, args:['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width:800,height:647 }, deviceScaleFactor:1 })
  const errors = []
  const requests = new Set()
  page.on('pageerror',error => errors.push(String(error)))
  page.on('request',request => requests.add(request.url()))
  await page.route('**/*',route => route.request().url().startsWith(address) ? route.continue() : route.abort())
  const physicsFps = process.env.PHASER_TEST_FPS === '30' ? 30 : 60
  await page.goto(address + '?proof=1&physicsFps=' + physicsFps)
  await page.waitForFunction(() => window.spriteforgeProof || document.querySelector('#status')?.dataset.state === 'error')
  assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
  const state = () => page.evaluate(() => window.spriteforgeProof.sample())
  const place = (x,y,hold=false) => page.evaluate(([x,y,hold]) => window.spriteforgeProof.place(x,y,hold),[x,y,hold])
  const atlasSlots = new Map(tileset.tiles.map(({id,col,row}) => [id,row*tileset.columns+col]))
  const spawn = manifest.spawn.map(n => n*32+16)
  const initial = await state()
  assert.deepEqual([initial.x,initial.y],spawn)
  assert.equal(initial.version,'4.0.0')
  assert.equal(initial.physicsFps,physicsFps)
  assert.ok(initial.tilemap && initial.physics)
  assert.deepEqual(initial.cells,tilemap.cells.map(id=>atlasSlots.get(id)))
  assert.deepEqual(initial.world,[manifest.width,manifest.height])
  assert.deepEqual(initial.props,manifest.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:p.anchor?[p.anchor[0]/p.width,p.anchor[1]/p.height]:[.5,1]})))
  assert.deepEqual(initial.blocks,[
    ...manifest.blocked.map(([x,y],i)=>({key:'tile-'+i,x:x*32,y:y*32,w:32,h:32})),
    ...manifest.props.flatMap((p,i)=>p.collision ? [{key:'prop-'+i,x:p.x-p.collision.width/2,y:p.y-p.collision.height/2,w:p.collision.width,h:p.collision.height}] : (p.collisionFootprints??[]).map((box,j)=>({key:'prop-'+i+':'+j,x:p.x+box.dx-box.width/2,y:p.y+box.dy-box.height/2,w:box.width,h:box.height}))),
  ])
  await page.locator('canvas').focus()
  await page.evaluate(() => window.spriteforgeProof.terrainOnly(true))
  await page.waitForTimeout(100)
  const atlasPng = PNG.sync.read(Buffer.from(file['atlas.png']))
  const terrain = new PNG({width:manifest.width,height:manifest.height})
  for (let i=0;i<tilemap.cells.length;i++) {
    const source = atlasSlots.get(tilemap.cells[i])
    PNG.bitblt(atlasPng,terrain,source%tileset.columns*32,Math.floor(source/tileset.columns)*32,32,32,
      i%tilemap.width*32,Math.floor(i/tilemap.width)*32)
  }
  let referenceScene
  if (reference) {
    const godot = unzipSync(await readFile(reference))
    for (const [name, bytes] of Object.entries(file)) {
      assert.ok(godot[name] && Buffer.from(godot[name]).equals(Buffer.from(bytes)), 'Engine packages differ at ' + name)
    }
    const captured = PNG.sync.read(Buffer.from(godot['terrain.png']))
    assert.ok(captured.data.equals(terrain.data), 'Godot reference pixels differ')
    if (godot['preview.png']) referenceScene = PNG.sync.read(Buffer.from(godot['preview.png']))
  }
  const framebuffer = () => page.locator('canvas').evaluate(canvas => canvas.toDataURL('image/png').split(',')[1]).then(png => Buffer.from(png,'base64'))
  const display = PNG.sync.read(await framebuffer())
  assert.deepEqual([display.width,display.height],[terrain.width,terrain.height])
  assert.ok(display.data.equals(terrain.data),'Live Phaser terrain pixels differ from package terrain.png')
  await page.evaluate(() => window.spriteforgeProof.terrainOnly(false))

  const move = async (key,ms) => {
    await page.keyboard.down(key)
    await page.waitForTimeout(ms)
    await page.keyboard.up(key)
    await page.waitForTimeout(50)
    return state()
  }
  const permissions = {}
  if (manifest.player) {
    assert.equal(initial.player.clip,'idle')
    assert.deepEqual(initial.player.anchor,manifest.player.anchor)
    if (manifest.player.clips.idle.length > 1) {
      await page.waitForFunction(() => window.spriteforgeProof.sample().player.frame !== 0,{}, {timeout:5000})
    }
    const idle = (await state()).player
    assert.equal(idle.image,manifest.player.clips.idle[idle.frame].image)
    await page.keyboard.down('ArrowRight')
    await page.waitForFunction((multi) => {
      const p=window.spriteforgeProof.sample().player
      return p.clip === 'walk' && (!multi || p.frame > 0)
    },manifest.player.clips.walk.length > 1, {timeout:5000})
    const walk = (await state()).player
    assert.deepEqual(walk.anchor,manifest.player.anchor)
    assert.equal(walk.image,(manifest.player.views?.[walk.facing] ?? manifest.player.clips).walk[walk.frame].image)
    if (physicsFps === 30) {
      const frames = await page.evaluate(async () => {
        const states = []
        for (let i=0;i<14;i++) {
          await new Promise(requestAnimationFrame)
          states.push(window.spriteforgeProof.sample().player.clip)
        }
        return states
      })
      assert.ok(frames.every(tag=>tag==='walk'), 'Walk flickered on interstitial render frames: ' + frames.join(','))
    }
    await page.keyboard.up('ArrowRight')
    await page.waitForFunction(() => window.spriteforgeProof.sample().player.clip === 'idle')
    await place(...spawn)
    permissions.authoredIdleWalk = true
    const mine = manifest.player.views?.down.mine
    if (mine?.some(({sound}) => sound)) {
      await page.locator('canvas').click({ position: {x: 5, y: 5} })
      await page.keyboard.down('ArrowDown')
      await page.waitForFunction(() => window.spriteforgeProof.sample().player.facing === 'down')
      await page.keyboard.up('ArrowDown')
      await place(...spawn)
      await page.keyboard.down('q')
      await page.waitForFunction(() => window.spriteforgeProof.sample().player.clip === 'mine')
      const mining = await state()
      await page.keyboard.down('ArrowLeft')
      await page.waitForFunction(() => window.spriteforgeProof.sample().player.events.some(({sound}) => sound))
      const sounded = await state()
      assert.deepEqual([sounded.x,sounded.y,sounded.player.facing],[mining.x,mining.y,'down'])
      assert.deepEqual(sounded.player.events.filter(({sound})=>sound), mine.flatMap(({event,sound},frame) =>
        sound ? [{event,sound,frame,facing:'down',clip:'mine',played:true}] : []))
      await page.keyboard.up('ArrowLeft')
      await page.waitForFunction(() => window.spriteforgeProof.sample().player.clip === 'idle')
      await page.waitForTimeout(150)
      assert.deepEqual((await state()).player.events.filter(({sound})=>sound), sounded.player.events.filter(({sound})=>sound))
      await page.keyboard.up('q')
      await place(...spawn)
      permissions.authoredMineWav = true
    }
  }
  let moved = await move('ArrowRight',300)
  assert.ok(moved.x > spawn[0]+16 && Math.abs(moved.y-spawn[1])<1)
  moved = await move('w',230)
  assert.ok(moved.y < spawn[1]-11)
  moved = await move('s',230)
  assert.ok(moved.y > spawn[1]-8)
  permissions.freeWalk = true

  for (const [i,wall] of manifest.blocked.entries()) {
    await place(wall[0]*32-26,wall[1]*32+16)
    moved = await move('ArrowRight',650)
    assert.ok(moved.contacts.includes('tile-'+i))
    if (manifest.player) {
      await page.keyboard.down('ArrowRight')
      await page.waitForTimeout(160)
      assert.equal((await state()).player.clip,'idle')
      await page.keyboard.up('ArrowRight')
    }
    assert.ok(Math.abs(moved.x - (wall[0]*32 - 5)) < 1.1)
  }
  permissions.blockedCell = manifest.blocked.length > 0

  // The original Harbor Court legacy fixture still exercises its exact fixed
  // collision, traversal and framebuffer assertions. Native projects may
  // declare multiple anchor-relative rectangles, not a centered legacy box.
  let prop = manifest.props[0]
  if (prop?.collision) {
    assert.ok(prop.collision)
    await place(prop.x-30,prop.y)
    moved = await move('d',650)
    assert.ok(moved.contacts.includes('prop-0'))
    assert.ok(Math.abs(moved.x - (prop.x - prop.collision.width/2 - 5)) < 1.1)
    permissions.propFootCollision = true
    const underY = prop.y - prop.collision.height/2 - 13
    await place(prop.x-28,underY)
    moved = await move('ArrowRight',490)
    assert.ok(moved.x > prop.x+12 && !moved.contacts.includes('prop-0'))
    assert.ok(moved.depth < prop.y)
    permissions.behindCanopyTraversal = true
    await place(prop.x-28,prop.y+20)
    moved = await move('ArrowRight',490)
    assert.ok(moved.x > prop.x+12 && !moved.contacts.includes('prop-0'))
    assert.ok(moved.depth > prop.y)
    permissions.frontTraversal = true
  } else {
    const r=5, clearance=r+1 // exact tangency may register an Arcade contact
    const boxes=initial.blocks
    const inWorld=([x,y])=>x>=r&&y>=r&&x<=manifest.width-r&&y<=manifest.height-r
    // Every approach and traversal is chosen from the actual exported
    // collision geometry, not a convenient arbitrary hard-coded coordinate.
    const clear=(a,b,except)=>inWorld(a)&&inWorld(b)&&!boxes.some(box=>
      box.key!==except&&
      Math.min(a[0],b[0])<box.x+box.w+clearance&&Math.max(a[0],b[0])>box.x-clearance&&
      Math.min(a[1],b[1])<box.y+box.h+clearance&&Math.max(a[1],b[1])>box.y-clearance)
    const nativeIndex=manifest.props.findIndex(p=>p.collisionFootprints?.length)
    assert.ok(nativeIndex>=0,'Expected a native prop with at least one footprint')
    prop=manifest.props[nativeIndex]
    const native=boxes.filter(b=>b.key.startsWith('prop-'+nativeIndex+':'))
    assert.equal(native.length,prop.collisionFootprints.length)
    const hit=[]
    for(const box of native){
      const cx=box.x+box.w/2,cy=box.y+box.h/2
      const routes=[
        {start:[cx,box.y-r-26],stop:[cx,box.y-r],key:'ArrowDown',axis:'y'},
        {start:[cx,box.y+box.h+r+26],stop:[cx,box.y+box.h+r],key:'ArrowUp',axis:'y'},
        {start:[box.x-r-26,cy],stop:[box.x-r,cy],key:'ArrowRight',axis:'x'},
        {start:[box.x+box.w+r+26,cy],stop:[box.x+box.w+r,cy],key:'ArrowLeft',axis:'x'}
      ]
      const route=routes.find(t=>clear(t.start,t.stop,box.key))
      if(!route)continue // contiguous/interior footprint may lack a clear external approach
      await place(...route.start)
      const moved=await move(route.key,650)
      assert.ok(moved.contacts.includes(box.key),'Missing physical contact: '+box.key)
      const stop=route.stop[route.axis==='x'?0:1]
      assert.ok(Math.abs(moved[route.axis]-stop)<1.1,'Incorrect native collision stop: '+box.key+' '+JSON.stringify(moved))
      hit.push(box.key)
    }
    assert.ok(hit.length>0,'No actual rectangle had a clear physical approach')
    permissions.propFootCollision=true
    permissions.nativeRectanglesTested=hit
    permissions.nativeRectanglesDeclared=native.length
    const art=PNG.sync.read(Buffer.from(file[prop.image]))
    const anchor=prop.anchor??[art.width/2,art.height]
    const base=[prop.x-anchor[0],prop.y-anchor[1]]
    const opaqueAt=(x,y)=>x>=base[0]&&x<base[0]+art.width&&y>=base[1]&&y<base[1]+art.height&&
      art.data[((y-base[1])*art.width+x-base[0])*4+3]===255
    const traversal=behind=>{
      for(let offset=16;offset<=48;offset++){
        const y=prop.y+(behind?-offset:offset),start=[prop.x-28,y],end=[prop.x+35,y]
        if(!clear(start,end))continue
        // For the behind case prove that the actor's trajectory actually
        // passes across opaque artwork, rather than beside the sprite.
        if(behind&&!Array.from({length:41},(_,i)=>start[0]+i).some(x=>opaqueAt(x,y-7)))continue
        return {start,end}
      }
    }
    for(const behind of [true,false]){
      const route=traversal(behind)
      assert.ok(route,'No clear '+(behind?'behind':'front')+' traversal near native prop')
      await place(...route.start)
      await page.keyboard.down('ArrowRight')
      try{
        await page.waitForFunction(x=>window.spriteforgeProof.sample().x>x,prop.x+12,{timeout:3000})
      }catch(error){throw Error('Actual native traversal failed: '+JSON.stringify({behind,route,state:((({x,y,depth,contacts})=>({x,y,depth,contacts}))(await state()))}),{cause:error})}
      finally{await page.keyboard.up('ArrowRight')}
      await page.waitForTimeout(50)
      const moved=await state()
      assert.ok(moved.x>prop.x+12,'Actual native traversal failed')
      assert.ok(!moved.contacts.some(key=>key.startsWith('prop-'+nativeIndex+':')))
      assert.ok(behind?moved.depth<prop.y:moved.depth>prop.y)
      permissions[behind?'behindCanopyTraversal':'frontTraversal']=true
    }
    if(referenceScene){
      // All actual props' native origin/depth were compared above; add four
      // visible opaque framebuffer samples per prop, using the exact engine
      // export's matching Godot preview as the independent pixel reference.
      await place(6,6,true);await page.waitForTimeout(100)
      const samples=[]
      for(const p of manifest.props){
        const a=PNG.sync.read(Buffer.from(file[p.image])),origin=p.anchor??[a.width/2,a.height]
        let count=0
        for(let y=0;y<a.height&&count<4;y++)for(let x=0;x<a.width&&count<4;x++){
          const off=(y*a.width+x)*4,X=p.x-origin[0]+x,Y=p.y-origin[1]+y
          if(!Number.isInteger(X)||!Number.isInteger(Y)||X<16&&Y<16||X<0||Y<0||X>=referenceScene.width||Y>=referenceScene.height||
            a.data[off+3]!==255||(x+y)%11!==0)continue
          const i=(Y*referenceScene.width+X)*4,color=a.data.subarray(off,off+4)
          if(!color.equals(referenceScene.data.subarray(i,i+4)))continue
          samples.push({x:X,y:Y,rgba:[...color]});count++
        }
        assert.ok(count>0,'No visible prop sample '+p.image)
      }
      const observed=await page.evaluate(points=>points.map(({x,y})=>window.spriteforgeProof.pixel(x,y)),samples)
      assert.deepEqual(observed,samples.map(p=>p.rgba),'Actual visible prop framebuffer mismatch')
      permissions.nativePropSamples=samples.length
    }
  }

  for (const [x,y,key,coord,target] of [
    [18,16,'ArrowLeft','x',5], [32,16,'ArrowUp','y',5],
    [manifest.width-18,36,'ArrowRight','x',manifest.width-5],
    [32,manifest.height-18,'ArrowDown','y',manifest.height-5],
  ]) {
    await place(x,y)
    moved = await move(key,370)
    assert.ok(Math.abs(moved[coord]-target)<1.1,'World edge ' + key + ' at ' + moved[coord])
  }
  permissions.worldBounds = true
  if (!manifest.player) {
  const art = PNG.sync.read(Buffer.from(file[prop.image]))
  const px = (x,y) => [...art.data.subarray((y*art.width+x)*4,(y*art.width+x)*4+4)]
  const opaque = (low,high) => {
    for (let y=low;y<high;y++) for(let x=Math.floor(art.width/2)-5;x<Math.ceil(art.width/2)+5;x++) {
      if (px(x,y)[3]===255 && px(x,y).join()!=='243,211,136,255') return [x,y]
    }
    throw Error('Could not find overlap pixel')
  }
  const colors = ['behind','front']
  const pivotY=prop.anchor?.[1]??art.height
  const points=prop.collision
    ? [opaque(1,art.height-15),opaque(art.height-8,art.height)]
    : [opaque(1,Math.max(2,pivotY-12)),opaque(Math.max(1,pivotY-10),art.height)]
  for (const [i,point] of points.entries()) {
    const [x,y] = [prop.x-(prop.anchor?.[0]??art.width/2)+point[0],prop.y-(prop.anchor?.[1]??art.height)+point[1]]
    await place(x,y+11,true)
    await page.waitForTimeout(100)
    const rendered = await page.evaluate(([x,y])=>window.spriteforgeProof.pixel(x,y),[x,y])
    assert.deepEqual(rendered,i===0?px(...point):[243,211,136,255],'Actual framebuffer ordering: ' + colors[i])
  }
  permissions.framebufferYSort = true
  }
  // Keep the packaged default spawn unchanged; capture the actor in front of the tree.
  await place(prop.x+18,prop.y+20)
  await page.waitForTimeout(120)
  await page.screenshot({ path:join(output,'harbor-court-phaser.png'),animations:'disabled' })
  await writeFile(join(output,'harbor-court-phaser-viewport.png'),await framebuffer())
  assert.deepEqual(errors,[])
  assert.ok([...requests].every(url=>url.startsWith(address)))
  proof = { ...permissions, phaser:initial.version,renderer:'Canvas',physicsFps,nativePixels:terrain.width*terrain.height,
    grid:[tilemap.width,tilemap.height], spawn, blockedCells:manifest.blocked.length, props:manifest.props.length, allRequestsLocal:true }
} catch(error) {
  testError=error
}
try { await cleanupSceneProof({browser,stopServer,work}) }
catch(error) {
  if(testError)throw new AggregateError([testError,error],'Scene proof and cleanup both failed')
  throw error
}
if(testError)throw testError
await writeFile(join(output,'harbor-court-phaser-proof.json'),JSON.stringify(proof,null,2)+'\n')
console.log(JSON.stringify(proof))
