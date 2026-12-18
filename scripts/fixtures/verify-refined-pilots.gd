extends SceneTree

const Loader = preload("res://pack/spriteforge.gd")
var failures := 0

func _initialize() -> void:
    verify.call_deferred()

func require(ok: bool, message: String) -> void:
    if not ok:
        failures += 1
        push_error(message)

func verify() -> void:
    var samples: Array = JSON.parse_string(FileAccess.get_file_as_string("res://walk-audit.json"))
    var actors := {}
    for row: Dictionary in samples:
        actors[row.assetId] = row
    var sprite := AnimatedSprite2D.new()
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sprite.sprite_frames = Loader.load_pack("res://pack")
    root.add_child(sprite)
    var count := 0
    var watered := false
    var state := {"loops": 0, "finished": 0}
    sprite.animation_looped.connect(func(): state.loops += 1)
    sprite.animation_finished.connect(func(): state.finished += 1)
    for clip: Dictionary in Loader.load_animations("res://pack"):
        var pilot := actors.has(clip.assetId)
        if not pilot and not (clip.tag == "water" and not watered): continue
        var key := StringName(clip.name)
        var elapsed := 0.0
        var loop: bool = clip.tag != "water"
        var markers: Array = []
        require(sprite.sprite_frames.get_animation_loop(key) == loop, "Loop changed")
        require(sprite.sprite_frames.get_frame_count(key) == clip.frames.size(), "Frame count changed")
        var origin := Vector2(40, 60)
        var planted := {}
        sprite.stop()
        sprite.position = origin
        sprite.play(key)
        sprite.pause()
        for i in range(clip.frames.size()):
            var frame: Dictionary = clip.frames[i]
            var ms := sprite.sprite_frames.get_frame_duration(key, i) / sprite.sprite_frames.get_animation_speed(key) * 1000
            require(is_equal_approx(ms, float(frame.ms)), "Timing changed")
            if frame.get("event") != null and not str(frame.event).is_empty(): markers.append(frame.event)
            if pilot and clip.tag == "walk":
                var row: Dictionary = actors[clip.assetId]
                var v := Vector2(row.velocity[0], row.velocity[1])
                var sample: Dictionary = row.samples[i]
                require(is_equal_approx(elapsed, float(sample.ms)), "Timing disagrees with exported pose")
                sprite.set_frame_and_progress(i, 0)
                sprite.position = origin + v * elapsed / 1000
                var axis := 0 if v.x != 0 else 1
                for foot in ["near", "far"]:
                    if (foot == "near" and i <= 4) or (foot == "far" and i >= 4):
                        var position := sprite.position[axis] + float(sample[foot][axis])
                        if not planted.has(foot): planted[foot] = position
                        require(absf(position - float(planted[foot])) <= 0.5, "Planted foot drift")
            elapsed += ms
        if pilot:
            count += 1
            if clip.tag == "walk": require(markers == ["step_near", "step_far"], "Walk events changed")
        else:
            watered = true
            require(markers == ["pour"], "Watering event changed")
        state.loops = 0
        state.finished = 0
        sprite.stop()
        sprite.play(key)
        await create_timer(elapsed / 1000 + .07).timeout
        require(state.loops == int(loop) and state.finished == int(not loop), "Runtime playback disagrees")
    require(count == 16 and watered, "Missing pilot or field clip")
    if failures == 0: print("Godot: 16 pilot clips and watering verified")
    quit(1 if failures else 0)
