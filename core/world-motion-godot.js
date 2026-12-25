import {prepareWorldWaterMotion,worldWaterMotionAtlas,WATER_FRAME_MS} from './world-water-motion.js'
import {worldEngineFiles} from './world-engine-project.js'
import {png,check} from './raster.js'
import {jsonFile} from './pack.js'
import {shortFlowRippleCount} from './waterway-motion.js'
import {digest} from './store.js'

const oldBackground=`    var bg := Sprite2D.new()
    bg.centered = false
    bg.texture = ImageTexture.create_from_image(read_png("res://world.png"))
    bg.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    add_child(bg)`
const animatedBackground=`    var bg := AnimatedSprite2D.new()
    bg.centered = false
    bg.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    var animation_meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://world-motion.json"))
    var atlas := read_png("res://world-motion.png")
    atlas.convert(Image.FORMAT_RGBA8)
    var frames := SpriteFrames.new()
    frames.rename_animation("default", "water")
    frames.set_animation_loop("water", true)
    frames.set_animation_speed("water", 1000.0 / float(animation_meta.frameDurationMs))
    for f in animation_meta.frames:
        var region := atlas.get_region(Rect2i(int(f.x),int(f.y),int(f.width),int(f.height)))
        frames.add_frame("water", ImageTexture.create_from_image(region))
    bg.sprite_frames = frames
    bg.animation = "water"
    add_child(bg)
    bg.play("water")`
const testMotion=`    if "--verify-motion" in OS.get_cmdline_user_args():
        if not await verify_motion(bg, animation_meta):
            return
        verify()
        return
`
const verification=`
func verify_motion(bg: AnimatedSprite2D, meta: Dictionary) -> bool:
    var sf := bg.sprite_frames
    if sf.get_frame_count("water") != 6 or not sf.get_animation_loop("water"):
        fail("Invalid animation frames or loop")
        return false
    if absf(sf.get_animation_speed("water") - 1000.0 / float(meta.frameDurationMs)) > 0.01:
        fail("Invalid animation speed")
        return false
    for i in range(6):
        var tex := sf.get_frame_texture("water",i)
        var im := tex.get_image()
        im.convert(Image.FORMAT_RGBA8)
        if im.get_width() != int(meta.frameWidth) or im.get_height() != int(meta.frameHeight):
            fail("Wrong animation frame size")
            return false
        var hashing := HashingContext.new()
        hashing.start(HashingContext.HASH_SHA256)
        hashing.update(im.get_data())
        if hashing.finish().hex_encode() != str(meta.frames[i].rgbaSha256) or sf.get_frame_duration("water",i) != 1.0:
            fail("Wrong animation frame pixels or relative duration")
            return false
    bg.stop()
    bg.set_frame_and_progress(0,0.0)
    bg.play("water")
    # Warm up to the first actual wrap; start measuring at a frame boundary.
    for warmup in range(6):
        await bg.frame_changed
        if bg.frame == 0:
            break
    if bg.frame != 0:
        fail("Animation did not wrap during warmup")
        return false
    var start := Time.get_ticks_msec()
    var observed: Array = []
    var intervals: Array = []
    var last := start
    for i in range(6):
        await bg.frame_changed
        var now := Time.get_ticks_msec()
        intervals.append(now-last)
        last=now
        observed.append(bg.frame)
        if bg.frame != (i+1)%6:
            fail("Animation frame sequence failed")
            return false
    var elapsed := Time.get_ticks_msec()-start
    if elapsed < 600 or elapsed > 900:
        fail("Animation playback timing outside tolerance: "+str(elapsed))
        return false
    print("WORLD_MOTION_PASS ",JSON.stringify({"frames":observed,"frameDurationMs":meta.frameDurationMs,"actualCycleMs":elapsed,"intervalsMs":intervals}))
    return true
`
export function worldMotionGodotFiles(recipe,scene){
 const p=prepareWorldWaterMotion(recipe),{atlas,frames}=worldWaterMotionAtlas(p),sheet=png(atlas)
 const files=worldEngineFiles(p.world,'godot',scene)
 check(typeof files['world.gd']==='string'&&files['world.gd'].includes(oldBackground)&&files['world.gd'].includes('    if "--verify" in OS.get_cmdline_user_args():'),'World Godot runtime no longer matches animated background adapter')
 const metadata={schemaVersion:1,renderer:'world-water-motion-v1',recipe:p.world.recipe,frameWidth:p.world.image.w,frameHeight:p.world.image.h,frameCount:6,frameDurationMs:WATER_FRAME_MS,loop:true,...(shortFlowRippleCount(p.water)?{shortFlowRippleCount:shortFlowRippleCount(p.water),motionProfile:'narrow-flow-fallback-v1'}:{}),atlasSha256:digest(sheet),routingMaskSha256:digest(png(p.world.routing)),frames:frames.map((f,i)=>({index:i,x:i%3*f.w,y:Math.floor(i/3)*f.h,width:f.w,height:f.h,durationMs:WATER_FRAME_MS,rgbaSha256:digest(f.data)}))}
 return {...files,'world-motion.png':sheet,'world-motion.json':jsonFile(metadata),'motion-mask.png':png(p.mask),'world.gd':files['world.gd'].replace(oldBackground,animatedBackground).replace('    if "--verify" in OS.get_cmdline_user_args():',testMotion+'    if "--verify" in OS.get_cmdline_user_args():')+verification}
}
