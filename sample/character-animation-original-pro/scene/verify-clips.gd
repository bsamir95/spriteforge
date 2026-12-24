extends SceneTree
const Loader = preload("res://pack/spriteforge.gd")
func _initialize() -> void:
    verify.call_deferred()
func require_ok(condition: bool, message: String) -> bool:
    if not condition:
        push_error(message)
        quit(1)
    return condition
func same_visible_rgba(a: PackedByteArray, b: PackedByteArray) -> bool:
    if a.size() != b.size(): return false
    for i in range(0,a.size(),4):
        if a[i+3] != b[i+3]: return false
        if a[i+3] != 0 and (a[i]!=b[i] or a[i+1]!=b[i+1] or a[i+2]!=b[i+2]): return false
    return true
func verify() -> void:
    var reference: Array = JSON.parse_string(FileAccess.get_file_as_string("res://generic-proof.json"))
    var source := Loader.load_animations("res://pack")
    var sprite := AnimatedSprite2D.new()
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sprite.sprite_frames = Loader.load_pack("res://pack")
    root.add_child(sprite)
    var total := 0
    for plan: Dictionary in reference:
        var key := StringName(plan.name)
        var matching: Array = source.filter(func(c): return c.name == plan.name)
        if not require_ok(matching.size()==1,"Missing "+plan.name): return
        var clip: Dictionary = matching[0]
        if not require_ok(sprite.sprite_frames.get_animation_loop(key)==plan.loop and sprite.sprite_frames.get_frame_count(key)==plan.frames.size(),"Count/loop mismatch "+plan.name): return
        for i in plan.frames.size():
            var expected: Dictionary = plan.frames[i]
            var tex := sprite.sprite_frames.get_frame_texture(key,i) as AtlasTexture
            var rendered := tex.atlas.get_image().get_region(Rect2i(tex.region))
            rendered.convert(Image.FORMAT_RGBA8)
            var ms := 1000.0*sprite.sprite_frames.get_frame_duration(key,i)/sprite.sprite_frames.get_animation_speed(key)
            if not require_ok(same_visible_rgba(rendered.get_data(),String(expected.rgba).hex_decode()),"Pixel mismatch "+plan.name): return
            if not require_ok(is_equal_approx(ms,float(expected.ms)) and clip.frames[i].get("event")==expected.event,"Timing/event mismatch "+plan.name): return
        sprite.stop()
        var visited := {0:true}
        var collect := func(): visited[sprite.frame] = true
        sprite.frame_changed.connect(collect)
        sprite.play(key)
        if plan.loop: await sprite.animation_looped
        else: await sprite.animation_finished
        sprite.frame_changed.disconnect(collect)
        if not require_ok(visited.size()==plan.frames.size(),"Missed playback frame "+plan.name): return
        total += visited.size()
        print("PASS ",plan.direction," ",plan.tag," ",visited.size()," frames ", "loop" if plan.loop else "one shot")
    print("PASS ",reference.size()," actual AnimatedSprite2D clips ",total," frames")
    quit()
