import assert from 'node:assert/strict'
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
const folder=resolve(process.argv[2]??'sample/blank-asset-benchmark/chicken'),bin=process.env.GODOT_BIN??'godot'
const dir=mkdtempSync(join(tmpdir(),'sf-hen-runtime-'))
try{
 const pack=join(dir,'pack');mkdirSync(pack)
 for(const [name,b] of Object.entries(unzipSync(readFileSync(join(folder,'godot.zip')))))writeFileSync(join(pack,name),b)
 writeFileSync(join(dir,'project.godot'),'config_version=5\n[application]\nconfig/name="Hen native animation check"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
 writeFileSync(join(dir,'verify.gd'),`extends SceneTree

func _initialize():
    call_deferred("run")

func run():
    var loader = load("res://pack/spriteforge.gd")
    var frames: SpriteFrames = loader.load_pack("res://pack")
    var clips: Array = loader.load_animations("res://pack")
    if frames.get_animation_names().size() != 12 or clips.size() != 12:
        quit(1)
        return
    var sprite = AnimatedSprite2D.new()
    sprite.sprite_frames = frames
    root.add_child(sprite)
    var results = []
    for clip in clips:
        var tag = StringName(clip.name)
        if frames.get_frame_count(tag) != clip.frames.size() or frames.get_animation_loop(tag) != clip.loop:
            quit(2)
            return
        for n in range(clip.frames.size()):
            var texture = frames.get_frame_texture(tag,n)
            var r = clip.frames[n].rect
            if texture.region != Rect2(r[0],r[1],r[2],r[3]) or abs(frames.get_frame_duration(tag,n)*100.0 - clip.frames[n].ms) > 0.001:
                quit(3)
                return
        sprite.stop()
        sprite.play(tag)
        sprite.frame = 0
        var seen = {}
        var wrapped = false
        var previous = 0
        for n in range(110):
            await process_frame
            seen[sprite.frame] = true
            if sprite.frame < previous:
                wrapped = true
            previous = sprite.frame
        if seen.size() != clip.frames.size() or (clip.loop and not wrapped) or (not clip.loop and sprite.is_playing()):
            prints("FAIL",clip.tag,clip.direction,seen.size(),wrapped,sprite.is_playing())
            quit(4)
            return
        results.push_back({"tag":clip.tag,"direction":clip.direction,"visited":seen.size(),"loop":clip.loop,"wrapped":wrapped,"finished":not sprite.is_playing()})
    print("HEN_RUNTIME ",JSON.stringify(results))
    quit(0)
`)
 const run=args=>{const r=spawnSync(bin,['--headless','--path',dir,...args],{encoding:'utf8',timeout:45000,maxBuffer:2_000_000});assert.equal(r.status,0,r.stdout+r.stderr+String(r.error??''));return r.stdout}
 run(['--editor','--import','--quit'])
 const text=run(['--fixed-fps','60','--quit-after','1800','--script','res://verify.gd'])
 const line=text.split('\n').find(s=>s.startsWith('HEN_RUNTIME '));assert.ok(line,text)
 const results=JSON.parse(line.slice(12));assert.equal(results.length,12)
 const report={engine:'Godot',headless:true,clips:12,frames:36,allFramesVisited:true,loopPlaybackConfirmed:true,nonLoopPeckFinishes:true,results}
 writeFileSync(join(folder,'godot-runtime.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{rmSync(dir,{recursive:true,force:true,maxRetries:5})}
