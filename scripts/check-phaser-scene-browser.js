import assert from 'node:assert/strict'
import { spawn as launchServer } from 'node:child_process'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { unzipSync, zipSync } from 'fflate'
import { PNG } from 'pngjs'
import { chromium } from 'playwright'

const args = process.argv.slice(2)
if (args.length !== 3) {
  console.error('Usage: node scripts/check-phaser-scene-browser.js <scene.zip> <phaser-4.0.0 package root> <output-dir>')
  process.exit(2)
}
const [source, phaser, output] = args.map(arg => resolve(arg))
const pkg = JSON.parse(await readFile(join(phaser, 'package.json')))
assert.equal(pkg.name, 'phaser')
assert.equal(pkg.version, '4.0.0')
const file = unzipSync(await readFile(source))
const manifest = JSON.parse(Buffer.from(file['scene.json']))
const tilemap = JSON.parse(Buffer.from(file['map.json']))
const tileset = JSON.parse(Buffer.from(file['tileset.json']))
const assets = ['scene.json','map.json','tileset.json','atlas.png',...manifest.props.map(prop => {
  assert.match(prop.image,/^prop-[a-z0-9-]+[.]png$/i)
  return prop.image
})]
const work = await mkdtemp(join(tmpdir(), 'spriteforge-phaser-scene-'))
let server, browser
try {
  const bundle = {}
  for (const name of ['index.html','game.js','serve.mjs','README.md'])
    bundle[name] = await readFile(new URL('./fixtures/phaser-scene/' + name,import.meta.url))
  bundle['vendor/phaser.min.js'] = await readFile(join(phaser,'dist','phaser.min.js'))
  bundle['vendor/PHASER-LICENSE.md'] = await readFile(join(phaser,'LICENSE.md'))
  for (const name of assets) {
    assert.ok(file[name]?.byteLength, 'Missing source asset ' + name)
    bundle['assets/' + name] = file[name]
  }
  const sha = (data) => createHash('sha256').update(data).digest('hex')
  bundle['provenance.json'] = Buffer.from(JSON.stringify({
    spriteforgeSceneSha256:sha(await readFile(source)), phaser: pkg.version, phaserDistSha256:sha(bundle['vendor/phaser.min.js']),
    originalAssets:Object.fromEntries(assets.map(name => [name, sha(file[name])])),
  },null,2) + '\n')
  await mkdir(join(work,'assets')); await mkdir(join(work,'vendor')); await mkdir(output,{recursive:true})
  for (const [name, bytes] of Object.entries(bundle)) await writeFile(join(work,name),bytes)
  await writeFile(join(output,'harbor-court-phaser.zip'),zipSync(bundle))
  server = launchServer(process.execPath,['serve.mjs'], { cwd:work, env: { ...process.env, PORT:'0' }, stdio:['ignore','pipe','inherit'] })
  const address = await new Promise((done,fail) => {
    const timeout = setTimeout(() => fail(new Error('Timed out starting isolated server')),5000)
    server.once('error',fail)
    server.once('exit',code => fail(new Error('Preview server quit: ' + code)))
    server.stdout.once('data',data => { clearTimeout(timeout); done(String(data).trim()) })
  })
  const executablePath = process.env.CHROMIUM || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
  browser = await chromium.launch({ executablePath, headless:true, args:['--no-sandbox'] })
  const page = await browser.newPage({ viewport: { width:800,height:647 }, deviceScaleFactor:1 })
  const errors = []
  const requests = new Set()
  page.on('pageerror',error => errors.push(String(error)))
  page.on('request',request => requests.add(request.url()))
  await page.route('**/*',route => route.request().url().startsWith(address) ? route.continue() : route.abort())
  await page.goto(address + '?proof=1')
  await page.waitForFunction(() => window.harborProof || document.querySelector('#status')?.dataset.state === 'error')
  assert.equal(await page.locator('#status').getAttribute('data-state'),'ready',errors.join('\n'))
  const state = () => page.evaluate(() => window.harborProof.sample())
  const place = (x,y,hold=false) => page.evaluate(([x,y,hold]) => window.harborProof.place(x,y,hold),[x,y,hold])
  const atlasSlots = new Map(tileset.tiles.map(({id,col,row}) => [id,row*tileset.columns+col]))
  const spawn = manifest.spawn.map(n => n*32+16)
  const initial = await state()
  assert.deepEqual([initial.x,initial.y],spawn)
  assert.equal(initial.version,'4.0.0')
  assert.ok(initial.tilemap && initial.physics)
  assert.deepEqual(initial.cells,tilemap.cells.map(id=>atlasSlots.get(id)))
  assert.deepEqual(initial.world,[manifest.width,manifest.height])
  assert.deepEqual(initial.props,manifest.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:[.5,1]})))
  assert.deepEqual(initial.blocks,[
    ...manifest.blocked.map(([x,y],i)=>({key:'tile-'+i,x:x*32,y:y*32,w:32,h:32})),
    ...manifest.props.flatMap((p,i)=>p.collision ? [{key:'prop-'+i,x:p.x-p.collision.width/2,y:p.y-p.collision.height/2,w:p.collision.width,h:p.collision.height}] : []),
  ])
  await page.locator('canvas').focus()
  await page.evaluate(() => window.harborProof.terrainOnly(true))
  await page.waitForTimeout(100)
  const terrain = PNG.sync.read(Buffer.from(file['terrain.png']))
  const framebuffer = () => page.locator('canvas').evaluate(canvas => canvas.toDataURL('image/png').split(',')[1]).then(png => Buffer.from(png,'base64'))
  const display = PNG.sync.read(await framebuffer())
  assert.deepEqual([display.width,display.height],[terrain.width,terrain.height])
  assert.ok(display.data.equals(terrain.data),'Live Phaser terrain pixels differ from package terrain.png')
  await page.evaluate(() => window.harborProof.terrainOnly(false))

  const move = async (key,ms) => {
    await page.keyboard.down(key)
    await page.waitForTimeout(ms)
    await page.keyboard.up(key)
    await page.waitForTimeout(50)
    return state()
  }
  const permissions = {}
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
    assert.ok(Math.abs(moved.x - (wall[0]*32 - 5)) < 1.1)
  }
  permissions.blockedCell = true

  const prop = manifest.props[0]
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
  const art = PNG.sync.read(Buffer.from(file[prop.image]))
  const px = (x,y) => [...art.data.subarray((y*art.width+x)*4,(y*art.width+x)*4+4)]
  const opaque = (low,high) => {
    for (let y=low;y<high;y++) for(let x=Math.floor(art.width/2)-5;x<Math.ceil(art.width/2)+5;x++) {
      if (px(x,y)[3]===255 && px(x,y).join()!=='243,211,136,255') return [x,y]
    }
    throw Error('Could not find overlap pixel')
  }
  const colors = ['behind','front']
  for (const [i,point] of [opaque(1,art.height-15),opaque(art.height-8,art.height)].entries()) {
    const [x,y] = [prop.x-art.width/2+point[0],prop.y-art.height+point[1]]
    await place(x,y+11,true)
    await page.waitForTimeout(100)
    const rendered = await page.evaluate(([x,y])=>window.harborProof.pixel(x,y),[x,y])
    assert.deepEqual(rendered,i===0?px(...point):[243,211,136,255],'Actual framebuffer ordering: ' + colors[i])
  }
  permissions.framebufferYSort = true
  // Keep the packaged default spawn unchanged; capture the actor in front of the tree.
  await place(prop.x+18,prop.y+20)
  await page.waitForTimeout(120)
  await page.screenshot({ path:join(output,'harbor-court-phaser.png'),animations:'disabled' })
  await writeFile(join(output,'harbor-court-phaser-viewport.png'),await framebuffer())
  assert.deepEqual(errors,[])
  assert.ok([...requests].every(url=>url.startsWith(address)))
  const proof = { ...permissions, phaser:initial.version,renderer:'Canvas',nativePixels:terrain.width*terrain.height,
    grid:[tilemap.width,tilemap.height], spawn, blockedCells:manifest.blocked.length, props:manifest.props.length, allRequestsLocal:true }
  await writeFile(join(output,'harbor-court-phaser-proof.json'),JSON.stringify(proof,null,2)+'\n')
  console.log(JSON.stringify(proof))
} finally {
  if (browser) await browser.close()
  if (server) server.kill()
  await rm(work,{recursive:true,force:true})
}
