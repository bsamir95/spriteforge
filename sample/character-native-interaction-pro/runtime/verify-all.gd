extends SceneTree
# Actual SpriteFrames loader; concurrently play each distinct exported clip with
# fixed 120 Hz game ticks. No frame skipping or speed-up in engine time.
const Loader = preload("res://pack/spriteforge.gd")
func _initialize() -> void:
    verify.call_deferred()
func require_ok(condition: bool, message: String) -> bool:
    if not condition:
        push_error(message)
        quit(1)
    return condition
func same_rgba(a: PackedByteArray, b: PackedByteArray) -> bool:
    if a.size() != b.size(): return false
    for i in range(0, a.size(), 4):
        if a[i+3] != b[i+3]: return false
        if a[i+3] != 0 and (a[i] != b[i] or a[i+1] != b[i+1] or a[i+2] != b[i+2]): return false
    return true
func verify() -> void:
    var clips: Array = Loader.load_animations("res://pack")
    var frames: SpriteFrames = Loader.load_pack("res://pack")
    var atlas := Image.load_from_file("res://pack/atlas.png")
    atlas.convert(Image.FORMAT_RGBA8)
    var report: Array = []
    var total := 0
    var states: Array = []
    var sprites: Array[AnimatedSprite2D] = []
    var max_ms: float = 0.0
    var names: Dictionary = {}
    for clip: Dictionary in clips:
        var key := StringName(clip.name)
        if not require_ok(not names.has(clip.name), "duplicate clip "+clip.name): return
        names[clip.name]=true
        if not require_ok(frames.get_animation_loop(key)==clip.loop and frames.get_frame_count(key)==clip.frames.size(),"clip count/loop "+clip.name): return
        var duration: float = 0.0
        var event_frames: Array = []
        for i in clip.frames.size():
            var entry: Dictionary = clip.frames[i]
            var tex := frames.get_frame_texture(key,i) as AtlasTexture
            var r: Array = entry.rect
            var rect := Rect2i(int(r[0]),int(r[1]),int(r[2]),int(r[3]))
            var actual := tex.atlas.get_image().get_region(Rect2i(tex.region))
            actual.convert(Image.FORMAT_RGBA8)
            var expected := atlas.get_region(rect)
            if not require_ok(Rect2i(tex.region)==rect and same_rgba(actual.get_data(), expected.get_data()),"atlas pixel/region "+clip.name+" "+str(i)): return
            var ms := 1000.0*frames.get_frame_duration(key,i)/frames.get_animation_speed(key)
            if not require_ok(is_equal_approx(ms,float(entry.ms)),"duration "+clip.name+" "+str(i)): return
            duration += float(entry.ms)
            if entry.has("event") and entry.event!=null and not str(entry.event).is_empty():
                event_frames.append({"position":i,"event":entry.event})
        max_ms=maxf(max_ms,duration)
        var state := {"visited":{},"ended":false,"ordered":[],"observedEvents":[],"observedSourceIndices":[]}
        states.append(state)
        var sprite := AnimatedSprite2D.new()
        sprite.sprite_frames=frames
        sprite.visible=false
        sprite.texture_filter=CanvasItem.TEXTURE_FILTER_NEAREST
        root.add_child(sprite)
        sprites.append(sprite)
        var observe := func():
            if not state.ended and state.ordered.size()<clip.frames.size():
                var pos := sprite.frame
                if state.ordered.is_empty() or state.ordered.back()!=pos:
                    state.visited[pos]=true
                    state.ordered.append(pos)
                    var entry: Dictionary=clip.frames[pos]
                    state.observedSourceIndices.append(int(entry.index))
                    var event=entry.get("event")
                    if event!=null and not str(event).is_empty():
                        state.observedEvents.append({"position":pos,"event":event})
        sprite.frame_changed.connect(observe)
        if clip.loop:
            sprite.animation_looped.connect(func(): state.ended=true)
        else:
            sprite.animation_finished.connect(func(): state.ended=true)
        sprite.play(key)
        if not require_ok(sprite.animation==key and sprite.frame==0 and sprite.is_playing(),"playback failed "+clip.name): return
        # AnimatedSprite2D may not emit frame_changed for initial frame zero.
        observe.call()
        report.append({"clip":clip.name,"tag":clip.tag,"direction":clip.direction,"frames":clip.frames.size(),"loop":clip.loop,"durationMs":duration,"events":event_frames,"sourceIndices":clip.frames.map(func(f): return int(f.index))})
    var limit:=ceili(max_ms/1000.0*120.0)+180
    for _i in range(limit):
        if states.all(func(s): return s.ended): break
        await process_frame
    for i in states.size():
        var state: Dictionary=states[i]
        var plan: Dictionary=report[i]
        if not require_ok(state.ended,"loop or one-shot did not finish "+plan.clip): return
        if not require_ok(state.visited.size()==plan.frames,"missed frame "+plan.clip+" "+str(state.ordered)): return
        var first_order: Array=state.ordered.slice(0,plan.frames)
        if not require_ok(first_order==range(plan.frames),"frame order "+plan.clip+" "+str(first_order)): return
        if not require_ok(state.observedEvents==plan.events, "actual event frame mismatch "+plan.clip): return
        if not require_ok(state.observedSourceIndices==plan.sourceIndices,"actual source frame mismatch "+plan.clip): return
        plan.visited=state.visited.size()
        plan.order=first_order
        plan.observedEvents=state.observedEvents
        plan.observedSourceIndices=state.observedSourceIndices
        total+=int(plan.frames)
        sprites[i].queue_free()
    var file:=FileAccess.open("res://runtime-proof.json",FileAccess.WRITE)
    file.store_string(JSON.stringify({"clips":report,"clipCount":report.size(),"frameCount":total,"fixedFps":120,"allActualPlayback":true,"allAtlasVisibleRGBA":true,"timingExact":true,"eventCallbacksExact":true,"sourceIndicesExact":true}, "\t"))
    file.close()
    print("PASS ",report.size()," actual concurrent AnimatedSprite2D clips / ",total," frame occurrences")
    quit()
