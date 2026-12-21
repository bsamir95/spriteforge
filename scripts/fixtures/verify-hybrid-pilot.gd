extends SceneTree

const Loader = preload("res://pack/spriteforge.gd")

func _initialize() -> void:
    verify.call_deferred()

func require(condition: bool, message: String) -> bool:
    if not condition:
        push_error(message)
        quit(1)
    return condition

# Godot's default alpha-border import bleeds RGB into invisible pixels.
# Compare every alpha byte and every pixel that actually contributes to display.
func same_visible_rgba(actual: PackedByteArray, expected: PackedByteArray) -> bool:
    if actual.size() != expected.size():
        return false
    for i in range(0, actual.size(), 4):
        if actual[i + 3] != expected[i + 3]:
            return false
        if actual[i + 3] != 0 and (actual[i] != expected[i] or actual[i + 1] != expected[i + 1] or actual[i + 2] != expected[i + 2]):
            return false
    return true

func verify() -> void:
    var reference: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://proof.json"))
    var clip := {}
    for entry in Loader.load_animations("res://pack"):
        if entry.tag == "walk":
            clip = entry
    if not require(not clip.is_empty() and clip.direction == "right", "Missing right-facing walk"):
        return
    var sprite := AnimatedSprite2D.new()
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sprite.sprite_frames = Loader.load_pack("res://pack")
    root.add_child(sprite)
    var key := StringName(clip.name)
    if not require(sprite.sprite_frames.get_frame_count(key) == reference.frames.size(), "Incorrect frame count"):
        return
    for i in reference.frames.size():
        var texture := sprite.sprite_frames.get_frame_texture(key, i) as AtlasTexture
        var rendered := texture.atlas.get_image().get_region(Rect2i(texture.region))
        rendered.convert(Image.FORMAT_RGBA8)
        if not require(same_visible_rgba(rendered.get_data(), String(reference.frames[i].rgba).hex_decode()), "Browser and Godot pixels differ on frame %d" % i):
            return
        var ms := 1000.0 * sprite.sprite_frames.get_frame_duration(key, i) / sprite.sprite_frames.get_animation_speed(key)
        if not require(is_equal_approx(ms, float(reference.frames[i].ms)) and clip.frames[i].get("event") == reference.frames[i].event, "Timing or event differs"):
            return
    var visited := {0: true}
    sprite.frame_changed.connect(func(): visited[sprite.frame] = true)
    sprite.play(key)
    await sprite.animation_looped
    if not require(visited.size() == reference.frames.size(), "Playback missed a frame"):
        return
    print("HYBRID_PILOT_OK: %d rendered frames, timing, events, full Godot loop" % visited.size())
    quit(0)
