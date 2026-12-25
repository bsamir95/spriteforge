// Validate the real exported, unmodified Godot and Phaser projects for a
// native variation scene. Separate runtime tests, not a simulator or mock.
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {spawn,spawnSync} from 'node:child_process';
import {unzipSync} from 'fflate';
import {chromium} from 'playwright';
import {digest} from '../../core/store.js';
import {watchProofServer} from '../../scripts/scene-proof-cleanup.js';
const out=resolve(process.argv[2]??'output/night-variation'),work=await mkdtemp(join(tmpdir(),'variation-runtime-'));
let browser,stopServer;
try{
 const files={};for(const target of ['godot','phaser']){
  files[target]=unzipSync(await readFile(join(out,`scene-${target}.zip`)));
  for(const [name,b] of Object.entries(files[target])){const p=join(work,target,name);await mkdir(dirname(p),{recursive:true});await writeFile(p,b)}
 }
 const scene=JSON.parse(Buffer.from(files.godot['scene.json']));
 const manifest=JSON.parse(Buffer.from(files.phaser['assets/scene.json']));assert.deepEqual(scene,manifest);
 const exactFiles=['scene.json','map.json','tileset.json','atlas.png','path-overlay.png',...scene.props.map(p=>p.image),...Object.keys(files.godot).filter(n=>/^player-\d+\.png$/.test(n))];
 for(const f of exactFiles)assert.ok(Buffer.from(files.godot[f]).equals(Buffer.from(files.phaser['assets/'+f])),f+' engine bytes differ');
 for(const p of scene.props)assert.equal(digest(files.godot[p.image]),p.sha256);
 assert.equal(digest(files.godot['path-overlay.png']),scene.pathOverlay.sha256);
 const root=join(work,'godot'),env={...process.env,XDG_DATA_HOME:root,XDG_CACHE_HOME:root,XDG_CONFIG_HOME:root};
 const invoke=args=>{const r=spawnSync(process.env.GODOT||'godot',['--headless','--audio-driver','Dummy','--path',root,...args],{env,encoding:'utf8',timeout:120000,maxBuffer:10_000_000});assert.equal(r.status,0,r.error?.message??r.stdout+'\n'+r.stderr);return r.stdout+'\n'+r.stderr};
 const imported=invoke(['--editor','--import']);
 const harness=`extends SceneTree
func _initialize() -> void:
    call_deferred("prove")
func fail(message: String) -> void:
    push_error(message)
    quit(1)
func pixel_diff(actual: Image, expected: Image) -> Array[int]:
    var a = actual.get_data()
    var b = expected.get_data()
    var visible = 0
    var hidden = 0
    if a.size() != b.size():
        return [999999,0]
    for i in range(0,a.size(),4):
        if a[i] == b[i] and a[i+1] == b[i+1] and a[i+2] == b[i+2] and a[i+3] == b[i+3]:
            continue
        if a[i+3] != b[i+3] or a[i+3] != 0 or b[i+3] != 0:
            visible += 1
        else:
            hidden += 1
    return [visible,hidden]
func prove() -> void:
    var root_scene = load("res://scene-main.tscn").instantiate()
    root.add_child(root_scene)
    await process_frame
    root_scene.test_mode = true
    root_scene.set_process(false)
    var manifest = JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    if root_scene.props.size() != manifest.props.size() or not root_scene.world.y_sort_enabled:
        return fail("Native props or Y-sort missing")
    var hidden_count = 0
    for i in range(manifest.props.size()):
        var spec = manifest.props[i]
        var prop = root_scene.props[i]
        var expected = Image.load_from_file("res://" + spec.image)
        expected.convert(Image.FORMAT_RGBA8)
        var actual = prop.texture.get_image()
        actual.convert(Image.FORMAT_RGBA8)
        var diff = pixel_diff(actual,expected)
        hidden_count += diff[1]
        if prop.position != Vector2(spec.x,spec.y) or prop.offset != -Vector2(spec.anchor[0],spec.anchor[1]) or diff[0] != 0:
            return fail("Prop native bytes or anchor differs " + str(i) + " pos=" + str(prop.position) + " expected=" + str(Vector2(spec.x,spec.y)) + " off=" + str(prop.offset) + " expectedOff=" + str(-Vector2(spec.anchor[0],spec.anchor[1])) + " visibleHidden=" + str(diff) + " sizes=" + str(actual.get_size()) + str(expected.get_size()))
    var overlay = root_scene.get_node("ContinuousPathOverlay")
    var expected_overlay = Image.load_from_file("res://path-overlay.png")
    expected_overlay.convert(Image.FORMAT_RGBA8)
    var actual_overlay = overlay.texture.get_image()
    actual_overlay.convert(Image.FORMAT_RGBA8)
    var overlay_diff = pixel_diff(actual_overlay,expected_overlay)
    hidden_count += overlay_diff[1]
    if overlay_diff[0] != 0:
        return fail("Live path overlay differs")
    var moved = false
    var start: Vector2 = root_scene.spawn
    for direction in [Vector2.RIGHT,Vector2.DOWN,Vector2.LEFT,Vector2.UP]:
        var delta = await root_scene.step(start,direction,60)
        if delta.dot(direction)>minf(18.0,float(manifest.get("player",{}).get("walkSpeed",108.0))*0.8):
            moved = true
            break
    if not moved:
        return fail("No clear movement from spawn")
    var hits = 0
    for entry in root_scene.blockers:
        if not entry.label.begins_with("prop "):
            continue
        var box: Rect2 = entry.rect
        for direction in [Vector2.RIGHT,Vector2.DOWN,Vector2.LEFT,Vector2.UP]:
            var reach = box.size.x/2.0 if direction.x else box.size.y/2.0
            var at = box.get_center()-direction*(reach+root_scene.RADIUS+9.0)
            if not root_scene.point_clear(at,root_scene.RADIUS):
                continue
            var delta = await root_scene.step(at,direction,75)
            if root_scene.collisions.has(entry.body) and delta.dot(direction)>0 and delta.dot(direction)<18:
                hits += 1
                break
    if hits == 0:
        return fail("No prop footprint collision proved")
    print("VARIATION PASS props=",root_scene.props.size()," reachable-footprints=",hits," visible overlay and Y-sort exact; transparent RGB differences=",hidden_count)
    quit(0)
`;
 await writeFile(join(root,'variation-proof.gd'),harness);
 const godot=invoke(['--script','res://variation-proof.gd']);assert.match(godot,/VARIATION PASS/);await writeFile(join(out,'godot-runtime.txt'),imported+'\n'+godot);
 console.log(godot.match(/VARIATION PASS.*/)[0]);
 const server=spawn(process.execPath,['serve.mjs'],{cwd:join(work,'phaser'),env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server);
 const address=await new Promise((done,fail)=>{const t=setTimeout(()=>fail(Error('server timeout')),10000);server.once('error',e=>{clearTimeout(t);fail(e)});server.once('exit',c=>{clearTimeout(t);fail(Error('server exited '+c))});server.stdout.once('data',d=>{clearTimeout(t);done(String(d).trim())})});
 browser=await chromium.launch({...(process.env.SPRITEFORGE_BROWSER_PATH?{executablePath:process.env.SPRITEFORGE_BROWSER_PATH}:{}),args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:Math.max(1100,scene.width+80),height:Math.max(900,scene.height+100)}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(address+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error');assert.equal(await page.locator('#status').getAttribute('data-state'),'ready');
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample());const first=await sample();
 assert.deepEqual(first.world,[scene.width,scene.height]);assert.equal(first.physics,true);assert.equal(first.tilemap,true);assert.equal(first.props.length,scene.props.length);
 assert.deepEqual(first.props.map(p=>[p.x,p.y]),scene.props.map(p=>[p.x,p.y]));
 const move=async(key,ms)=>{await page.locator('canvas').focus();await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);return sample()};
 const start=[first.x,first.y],moveCheck=async()=>{for(const [key,axis,sign] of [['ArrowRight','x',1],['ArrowDown','y',1],['ArrowLeft','x',-1],['ArrowUp','y',-1]]){await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),start);const v=await move(key,1100);if(sign*(v[axis]-first[axis])>Math.min(18,(scene.player?.walkSpeed??110)*.8))return {key,x:v.x,y:v.y,player:v.player};}throw Error('No movement from spawn')};
 const moved=await moveCheck();if(scene.player)assert.deepEqual(moved.player.anchor,scene.player.anchor);
 const directions={};if(scene.player?.views){for(const [facing,key,axis,sign] of [['right','ArrowRight','x',1],['left','ArrowLeft','x',-1],['down','ArrowDown','y',1],['up','ArrowUp','y',-1]]){
  await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),start);await page.locator('canvas').focus();await page.keyboard.down(key);const frames=new Set();let last;
  for(let i=0;i<40;i++){await page.waitForTimeout(44);last=await sample();const v=last.player;if(v?.clip==='walk'&&v.facing===facing){assert.equal(v.image,scene.player.views[facing].walk[v.frame].image);assert.deepEqual(v.anchor,scene.player.anchor);frames.add(v.frame);}if(frames.size===scene.player.views[facing].walk.length)break;}
  await page.keyboard.up(key);assert.equal(frames.size,scene.player.views[facing].walk.length,`Actual ${facing} walking frames not all observed`);assert.ok(sign*(last[axis]-first[axis])>3,'No directional movement');directions[facing]={observedFrames:frames.size,position:[last.x,last.y],stableAnchor:true};
 }}
 let hit=null;for(const b of first.blocks.filter(b=>String(b.key).startsWith('prop-'))){const x=b.x+b.w/2,y=b.y+b.h+15;if(x<8||y>scene.height-8)continue;await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[x,y]);const v=await move('ArrowUp',1300);if(v.contacts?.includes(b.key)){hit={key:b.key,start:[x,y],stop:[v.x,v.y],contacts:v.contacts};break;}}
 assert.ok(hit,'No reachable Phaser prop collision');await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),start);await page.waitForTimeout(100);await page.screenshot({path:join(out,'phaser-live.png')});assert.deepEqual(errors,[]);
 const proof={godot:godot.match(/VARIATION PASS.*/)[0],phaser:{version:first.version,world:first.world,props:first.props.length,spawn:start,moved,directions,hit,errors},engineFilesExact:exactFiles.length};await writeFile(join(out,'runtime.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof,null,2));
}finally{await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true,maxRetries:5})}
