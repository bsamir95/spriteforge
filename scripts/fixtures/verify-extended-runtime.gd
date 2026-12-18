extends SceneTree
const Loader = preload("res://pack/spriteforge.gd")
var failures := 0
var verified := 0
var max_wait := 0.0

func _initialize() -> void:
    verify.call_deferred()

func require(ok: bool, message: String) -> void:
    if not ok:
        failures += 1
        push_error(message)

func test_clip(clip: Dictionary, frames: SpriteFrames) -> void:
    var actor := AnimatedSprite2D.new()
    actor.sprite_frames = frames
    root.add_child(actor)
    var name := StringName(clip.name)
    var loop: bool = clip.loop
    var seconds := 0.0
    require(frames.get_animation_loop(name) == loop, "Wrong loop mode: " + str(name))
    require(frames.get_frame_count(name) == clip.frames.size(), "Wrong frame count: " + str(name))
    var expected: Array = []
    for i in range(clip.frames.size()):
        var actual := frames.get_frame_duration(name, i) / frames.get_animation_speed(name)
        require(is_equal_approx(actual, float(clip.frames[i].ms) / 1000.0), "Wrong frame duration")
        seconds += actual
        var event = clip.frames[i].get("event")
        if event != null and not str(event).is_empty(): expected.append(event)
    max_wait = maxf(max_wait, seconds)
    var actual: Array = []
    var state := {"loops": 0, "finished": 0}
    var first = clip.frames[0].get("event")
    if first != null and not str(first).is_empty(): actual.append(first)
    actor.frame_changed.connect(func():
        if actor.frame > 0 and state.loops == 0:
            var event = clip.frames[actor.frame].get("event")
            if event != null and not str(event).is_empty(): actual.append(event)
    )
    actor.animation_looped.connect(func(): state.loops += 1)
    actor.animation_finished.connect(func(): state.finished += 1)
    actor.play(name)
    await create_timer(seconds + 0.07).timeout
    require(actual == expected, "Wrong markers: " + str(name))
    require(state.loops == int(loop) and state.finished == int(not loop), "Wrong playback: " + str(name))
    verified += 1
    actor.queue_free()

func verify() -> void:
    var tags: Array = JSON.parse_string(FileAccess.get_file_as_string("res://tags.json"))
    var frames := Loader.load_pack("res://pack")
    for clip: Dictionary in Loader.load_animations("res://pack"):
        if tags.has(clip.tag): test_clip(clip, frames)
    await create_timer(max_wait + 0.25).timeout
    require(verified == 156, "Expected 156 played clips")
    if failures == 0: print("Godot: 156 extended clips played across three archetypes and four directions")
    quit(1 if failures else 0)
