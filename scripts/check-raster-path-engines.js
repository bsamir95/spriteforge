import assert from 'node:assert/strict'
import {mkdtemp,readFile,writeFile,mkdir,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createServer} from 'node:http'
import {unzipSync} from 'fflate'
import {PNG} from 'pngjs'
import {chromium} from 'playwright'

const zipPath=resolve(process.argv[2]),output=resolve(process.argv[3]??'output/path-engine-proof')
const files=unzipSync(await readFile(zipPath))
const names=['ground.png','path.png','composite.png','path.json']
for(const name of names)assert.ok(files[name]?.length,'Missing '+name)
const images=Object.fromEntries(names.slice(0,3).map(name=>[name,PNG.sync.read(Buffer.from(files[name]))]))
const {width,height}=images['composite.png']
for(const im of Object.values(images))assert.deepEqual([im.width,im.height],[width,height])
let visible=0
for(let i=0;i<images['composite.png'].data.length;i+=4){
 const g=images['ground.png'].data,p=images['path.png'].data,c=images['composite.png'].data
 assert.equal(g[i+3],255);assert.ok(p[i+3]===0||p[i+3]===255)
 if(p[i+3])visible++
 assert.ok(c.subarray(i,i+4).equals((p[i+3]?p:g).subarray(i,i+4)),'Binary layer composition differs')
}
assert.ok(visible>0&&visible<width*height)
await mkdir(output,{recursive:true})
const dir=await mkdtemp(join(tmpdir(),'spriteforge-path-engine-'))
let server,browser
try{
 for(const name of names)await writeFile(join(dir,name),files[name])
 await writeFile(join(dir,'project.godot'),`config_version=5
[application]
config/name="SpriteForge raster path proof"
[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
`)
 await writeFile(join(dir,'proof.gd'),`extends SceneTree
func _initialize():
    verify.call_deferred()
func fail(msg: String):
    printerr(msg)
    quit(1)
func verify():
    var ground = Image.load_from_file("res://ground.png")
    var path = Image.load_from_file("res://path.png")
    var expected = Image.load_from_file("res://composite.png")
    if ground == null or path == null or expected == null:
        return fail("PNG import failed")
    ground.convert(Image.FORMAT_RGBA8)
    path.convert(Image.FORMAT_RGBA8)
    expected.convert(Image.FORMAT_RGBA8)
    if ground.get_size() != expected.get_size() or path.get_size() != expected.get_size():
        return fail("Layer sizes differ")
    var backdrop = Sprite2D.new()
    var road = Sprite2D.new()
    backdrop.texture = ImageTexture.create_from_image(ground)
    backdrop.centered = false
    backdrop.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    road.texture = ImageTexture.create_from_image(path)
    road.centered = false
    road.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    road.z_index = 1
    root.add_child(backdrop)
    root.add_child(road)
    var rendered = ground.duplicate()
    rendered.blend_rect(path, Rect2i(Vector2i.ZERO,path.get_size()),Vector2i.ZERO)
    if rendered.get_data() != expected.get_data():
        return fail("Godot Image blend differs")
    if Vector2i(backdrop.texture.get_size()) != expected.get_size() or Vector2i(road.texture.get_size()) != expected.get_size() or road.z_index <= backdrop.z_index:
        return fail("Texture or order mismatch")
    print("PASS Godot raster path: two native Sprite2D textures, nearest filter, exact RGBA layer composite ",expected.get_size())
    quit()
`)
 const godot=spawnSync(process.env.GODOT||'godot',['--headless','--path',dir,'--script','proof.gd','--quit-after','10'],{encoding:'utf8',timeout:60000,env:{...process.env,GODOT_SILENCE_ROOT_WARNING:'1',XDG_DATA_HOME:dir,XDG_CONFIG_HOME:dir,XDG_CACHE_HOME:dir}})
 assert.equal(godot.status,0,(godot.stdout??'')+(godot.stderr??''))
 assert.match(godot.stdout,/PASS Godot raster path/,(godot.stdout??'')+(godot.stderr??''))
 await writeFile(join(output,'godot.log'),godot.stdout+godot.stderr)
 // Real Phaser Canvas framebuffer, with two image layers at native scale.
 const html=Buffer.from(`<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;overflow:hidden;background:#000}canvas{image-rendering:pixelated;display:block}</style></head><body><script src="/phaser.js"></script><script>
 class Proof extends Phaser.Scene {
  preload(){this.load.image('ground','/ground.png');this.load.image('path','/path.png');}
  create(){const a=this.add.image(0,0,'ground').setOrigin(0);const b=this.add.image(0,0,'path').setOrigin(0).setDepth(1);window.proof={ground:[a.width,a.height],path:[b.width,b.height],scale:[a.scaleX,a.scaleY,b.scaleX,b.scaleY],depth:[a.depth,b.depth],version:Phaser.VERSION};}
 }
 new Phaser.Game({type:Phaser.CANVAS,width:${width},height:${height},pixelArt:true,antialias:false,roundPixels:true,backgroundColor:'#000000',scene:Proof,audio:{noAudio:true},banner:false});</script></body></html>`)
 const phaser=await readFile(resolve('node_modules/phaser/dist/phaser.min.js'))
 server=createServer((req,res)=>{
   const path=req.url
   const buffer=path==='/'?html:path==='/phaser.js'?phaser:path==='/ground.png'?files['ground.png']:path==='/path.png'?files['path.png']:null
   if(!buffer){res.writeHead(404);res.end();return}
   res.setHeader('Content-Type',path==='/'?'text/html':path==='/phaser.js'?'application/javascript':'image/png')
   res.end(buffer)
 })
 await new Promise(done=>server.listen(0,'127.0.0.1',done))
 const url='http://127.0.0.1:'+server.address().port+'/'
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||undefined,headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 const requests=[];page.on('request',r=>requests.push(r.url()))
 await page.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort())
 await page.goto(url)
 const canvas=page.locator('canvas')
 await page.waitForFunction(()=>window.proof)
 await page.waitForTimeout(100)
 const probe=await page.evaluate(()=>window.proof)
 assert.deepEqual(probe.ground,[width,height]);assert.deepEqual(probe.path,[width,height])
 assert.deepEqual(probe.scale,[1,1,1,1]);assert.deepEqual(probe.depth,[0,1])
 const got=Buffer.from(await canvas.evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64')
 const display=PNG.sync.read(got)
 assert.deepEqual([display.width,display.height],[width,height])
 assert.ok(display.data.equals(images['composite.png'].data),'Actual Phaser RGBA framebuffer differs')
 assert.deepEqual(errors,[])
 assert.ok(requests.every(r=>r.startsWith(url)))
 await writeFile(join(output,'phaser-framebuffer.png'),got)
 const report={width,height,visiblePathPixels:visible,rgbaPixels:width*height,phaserVersion:probe.version,actualPhaserFramebufferExact:true,godotNativeSpriteLayersAndComposite:true,gameCollisionGenerated:false,editableTileMapGenerated:false,allLocal:true}
 await writeFile(join(output,'engine-proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
}finally{
 await browser?.close()
 if(server)await new Promise(r=>server.close(r))
 await rm(dir,{recursive:true,force:true})
}
