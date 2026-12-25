extends SceneTree

var failed := false
var checks := 0

func assert_live(ok: bool, message: String) -> bool:
    if not ok:
        printerr("Live decoration proof: " + message)
        failed = true
    return ok

func image_sha(texture: Texture2D) -> String:
    var image := texture.get_image()
    image.convert(Image.FORMAT_RGBA8)
    var ctx := HashingContext.new()
    ctx.start(HashingContext.HASH_SHA256)
    ctx.update(image.get_data())
    return ctx.finish().hex_encode()

func independently_select(frames: Array, phase: float) -> int:
    var cursor := 0.0
    for i in range(frames.size()):
        cursor += float(frames[i].duration)
        if phase < cursor:
            return i
    return -1

func inspect_scene(node: Node, manifest: Dictionary, expected: Dictionary) -> bool:
    for item: Dictionary in node.live_props:
        var p: Dictionary = manifest.props[item.index]
        var sprite: Sprite2D = item.sprite
        var index := independently_select(p.animation.frames, float(item.time))
        if not assert_live(index >= 0 and index == item.frame, "frame index disagrees with manifest timeline"):
            return false
        if not assert_live(image_sha(sprite.texture) == expected[p.animation.frames[index].image], "displayed texture RGBA differs from exported native frame"):
            return false
        if not assert_live(sprite.position == Vector2(p.x, p.y) and sprite.offset == -Vector2(p.anchor[0], p.anchor[1]) and sprite.get_parent().y_sort_enabled and not sprite.centered, "native placement, anchor, or Y-sort changed"):
            return false
        if not assert_live(sprite.texture.get_size() == Vector2(p.width, p.height), "native canvas dimensions changed"):
            return false
        checks += 1
    return true

func _initialize() -> void:
    call_deferred("run_live")

func run_live() -> void:
    var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var expected: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://expected-native.json"))
    var scene: Node = load("res://scene-main.tscn").instantiate()
    root.add_child(scene)
    if not assert_live(scene.live_props.size() == expected["animatedCount"], "animation instances missing"):
        quit(1)
        return
    var seen := {}
    var wraps := {}
    var previous := {}
    for item: Dictionary in scene.live_props:
        seen[item.index] = {}
        wraps[item.index] = false
        previous[item.index] = item.time
    # Godot's real _process(delta) drives every instance for 160 native ticks.
    for n in range(160):
        await process_frame
        if not inspect_scene(scene, manifest, expected):
            quit(1)
            return
        for item: Dictionary in scene.live_props:
            seen[item.index][item.frame] = true
            if float(item.time) < float(previous[item.index]):
                wraps[item.index] = true
            previous[item.index] = item.time
    for item: Dictionary in scene.live_props:
        if not assert_live(seen[item.index].size() == item.durations.size() and wraps[item.index], "real _process did not play every native frame and wrap"):
            quit(1)
            return
    scene.set_process(false)
    var times := [0, 1, 5000]
    for item: Dictionary in scene.live_props:
        var cumulative := 0
        for d in item.durations:
            cumulative += d
            var boundary := posmod(cumulative - int(item.phase), int(item.total))
            times.append(boundary)
            if boundary > 0:
                times.append(boundary - 1)
            times.append(boundary + 1)
    for ms in times:
        for item: Dictionary in scene.live_props:
            item.time = float(item.phase)
        scene.advance_live_props(float(ms))
        if not inspect_scene(scene, manifest, expected):
            quit(1)
            return
    print("LIVE_DECORATION_PROOF " + JSON.stringify({"instances":scene.live_props.size(),"automaticTicks":160,"seen":seen.duplicate(true),"wraps":wraps,"boundarySamples":times.size(),"nativeChecks":checks,"ySort":true,"anchor":true,"rgbaExact":true}))
    quit(0 if not failed else 1)
