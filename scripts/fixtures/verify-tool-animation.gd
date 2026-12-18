extends SceneTree

const Loader = preload("res://pack/spriteforge.gd")
var failures := 0

func _initialize() -> void:
    verify.call_deferred()

func require(ok: bool, message: String) -> void:
    if not ok:
        failures += 1
        push_error(message)

func pixels(sprite: AnimatedSprite2D, clip: Dictionary, index: int) -> PackedByteArray:
    var texture := sprite.sprite_frames.get_frame_texture(StringName(clip.name), index) as AtlasTexture
    return texture.atlas.get_image().get_region(Rect2i(texture.region)).get_data()

func verify() -> void:
    var clips := {}
    for entry in Loader.load_animations("res://pack"):
        clips[entry.tag] = entry
    var sprite := AnimatedSprite2D.new()
    sprite.sprite_frames = Loader.load_pack("res://pack")
    root.add_child(sprite)
    if not clips.has("water"):
        await verify_idle_walk(sprite, clips)
        if clips.has("attack"):
            await verify_actions(sprite, clips)
        sprite.queue_free()
        quit(1 if failures else 0)
        return
    var state := {"finished": 0, "looped": 0}
    sprite.animation_finished.connect(func(): state.finished += 1)
    sprite.animation_looped.connect(func(): state.looped += 1)
    var sequence := ["water", "equip-axe", "chop", "equip-can", "water"]
    var previous: Dictionary = {}
    for tag in sequence:
        var clip: Dictionary = clips[tag]
        var name := StringName(clip.name)
        require(not sprite.sprite_frames.get_animation_loop(name), tag + " should be one-shot")
        require(sprite.sprite_frames.get_frame_count(name) == clip.frames.size(), tag + " frame count changed")
        if not previous.is_empty():
            require(pixels(sprite, previous, previous.frames.size() - 1) == pixels(sprite, clip, 0), tag + " transition pixels changed")
        state.finished = 0
        state.looped = 0
        var events: Array = []
        var first: String = clip.frames[0].get("event", "")
        if not first.is_empty():
            events.append(first)
        var visit := func():
            if sprite.animation == name and sprite.frame > 0:
                var marker: String = clip.frames[sprite.frame].get("event", "")
                if not marker.is_empty():
                    events.append(marker)
        sprite.stop()
        sprite.frame_changed.connect(visit)
        sprite.play(name)
        var total := 0.0
        for index in range(clip.frames.size()):
            var duration := sprite.sprite_frames.get_frame_duration(name, index) / sprite.sprite_frames.get_animation_speed(name)
            require(is_equal_approx(duration, float(clip.frames[index].ms) / 1000.0), tag + " frame duration changed")
            total += duration
        await create_timer(total + 0.12).timeout
        sprite.frame_changed.disconnect(visit)
        require(state.looped == 0 and state.finished == 1, tag + " must finish once")
        require(not sprite.is_playing() and sprite.frame == clip.frames.size() - 1, tag + " did not hold its final frame")
        var expected: Array = {"water": ["pour"], "equip-axe": ["equip_axe"], "chop": ["contact"], "equip-can": ["equip_can"]}[tag]
        require(events == expected, tag + " emitted the wrong markers")
        print("%s %d frames %d ms %s" % [tag, clip.frames.size(), roundi(total * 1000), events])
        previous = clip
    var walk: Dictionary = clips.walk
    require(sprite.sprite_frames.get_animation_loop(StringName(walk.name)), "walk must loop")
    print("Four boundaries matched the rendered pixels.")
    await verify_carry(sprite, clips)
    if clips.has("idle"):
        await verify_idle_walk(sprite, clips)
    if clips.has("attack"):
        await verify_actions(sprite, clips)
    sprite.queue_free()
    quit(1 if failures else 0)

func verify_idle_walk(sprite: AnimatedSprite2D, clips: Dictionary) -> void:
    var loops := {"count": 0}
    var repeat := func(): loops.count += 1
    sprite.animation_looped.connect(repeat)
    for tag: String in ["idle", "walk", "idle"]:
        var clip: Dictionary = clips[tag]
        var name := StringName(clip.name)
        require(sprite.sprite_frames.get_animation_loop(name), tag + " must loop")
        loops.count = 0
        sprite.stop()
        sprite.play(name)
        var total := 0.0
        for frame in clip.frames:
            total += float(frame.ms) / 1000.0
        await create_timer(total + 0.08).timeout
        require(loops.count == 1 and sprite.is_playing(), tag + " did not loop")
    sprite.animation_looped.disconnect(repeat)
    print("Modular idle and walk loops passed.")

func verify_actions(sprite: AnimatedSprite2D, clips: Dictionary) -> void:
    var expected := {"run": ["step_near", "step_far"], "jump": ["takeoff", "land"], "attack": ["impact"], "hurt": ["hurt"], "ko": ["down"]}
    if clips.has("fish-wait"):
        expected.merge({"mine": ["mine_impact"], "scythe": ["cut_grass"], "fish-cast": ["cast_line", "line_land"], "fish-wait": [], "fish-reel": ["reel_pull", "line_clear"], "dig": ["dig_ground", "lift_soil"]})
        var ready := pixels(sprite, clips["fish-wait"], 0)
        require(ready == pixels(sprite, clips["fish-cast"], clips["fish-cast"].frames.size() - 1), "cast does not land on the fishing ready pose")
        require(ready == pixels(sprite, clips["fish-reel"], 0), "reel does not start at the fishing ready pose")
    for tag: String in expected:
        var clip: Dictionary = clips[tag]
        var name := StringName(clip.name)
        var loop := tag in ["run", "fish-wait"]
        require(sprite.sprite_frames.get_animation_loop(name) == loop, tag + " has the wrong loop mode")
        var counters := {"loops": 0, "finished": 0}
        var markers: Array = []
        var first: String = clip.frames[0].get("event", "")
        if not first.is_empty():
            markers.append(first)
        var visit := func():
            if sprite.animation == name and sprite.frame > 0:
                var marker: String = clip.frames[sprite.frame].get("event", "")
                if not marker.is_empty():
                    markers.append(marker)
        var repeat := func(): counters.loops += 1
        var finish := func(): counters.finished += 1
        sprite.stop()
        sprite.frame_changed.connect(visit)
        sprite.animation_looped.connect(repeat)
        sprite.animation_finished.connect(finish)
        sprite.play(name)
        var total := 0.0
        for f in clip.frames:
            total += float(f.ms) / 1000.0
        await create_timer(total + 0.08).timeout
        sprite.frame_changed.disconnect(visit)
        sprite.animation_looped.disconnect(repeat)
        sprite.animation_finished.disconnect(finish)
        require(markers == expected[tag], tag + " emitted the wrong markers")
        require(counters.loops == int(loop) and counters.finished == int(not loop), tag + " playback mode changed")
        if not loop:
            require(not sprite.is_playing() and sprite.frame == clip.frames.size() - 1, tag + " did not hold its final pose")
    print("Run, jump, attack, hurt and KO passed.")
    if clips.has("fish-wait"):
        print("Mine, scythe, fishing and dig passed.")

func verify_carry(sprite: AnimatedSprite2D, clips: Dictionary) -> void:
    var ready := pixels(sprite, clips["carry-idle"], 0)
    require(ready == pixels(sprite, clips["pick-up"], clips["pick-up"].frames.size() - 1), "pick-up changed the carry-ready pose")
    require(ready == pixels(sprite, clips["carry-walk"], 0), "carry walk does not enter on the ready pose")
    require(ready == pixels(sprite, clips["put-down"], 0), "put-down does not enter on the ready pose")
    var events := {"pick-up": ["grab"], "put-down": ["release"], "till": ["till_soil"], "plant": ["plant_seed"], "harvest": ["harvest_crop"]}
    for tag: String in ["pick-up", "carry-idle", "carry-walk", "put-down", "till", "plant", "harvest"]:
        var clip: Dictionary = clips[tag]
        var name := StringName(clip.name)
        var loop := tag.begins_with("carry-")
        require(sprite.sprite_frames.get_animation_loop(name) == loop, tag + " has the wrong loop mode")
        var markers: Array = []
        var counts := {"finished": 0, "looped": 0}
        var visit := func():
            if sprite.animation == name:
                var marker: String = clip.frames[sprite.frame].get("event", "")
                if not marker.is_empty():
                    markers.append(marker)
        var finish := func(): counts.finished += 1
        var repeat := func(): counts.looped += 1
        sprite.stop()
        sprite.frame_changed.connect(visit)
        sprite.animation_finished.connect(finish)
        sprite.animation_looped.connect(repeat)
        sprite.play(name)
        var total := 0.0
        for frame in clip.frames:
            total += float(frame.ms) / 1000.0
        await create_timer(total + 0.08).timeout
        sprite.frame_changed.disconnect(visit)
        sprite.animation_finished.disconnect(finish)
        sprite.animation_looped.disconnect(repeat)
        if loop:
            require(counts.looped == 1 and counts.finished == 0 and sprite.is_playing(), tag + " must loop")
        else:
            require(counts.looped == 0 and counts.finished == 1 and not sprite.is_playing(), tag + " must finish once")
            require(markers == events[tag], tag + " emitted the wrong marker")
    print("Carry handoff and both loops passed.")
    print("Tilling, plant and harvest markers passed.")
