extends SceneTree
func _initialize() -> void:
    call_deferred("probe")
func probe() -> void:
    var scene = load("res://scene-main.tscn").instantiate()
    root.add_child(scene)
    await process_frame
    var manifest = JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var wheel_index: int = -1
    for i in range(manifest.props.size()):
        var p: Dictionary = manifest.props[i]
        if p.x == 300 and p.y == 375 and p.get("animation", {}).get("tag") == "spin":
            wheel_index = i
    assert(wheel_index >= 0)
    var wheel: Dictionary = {}
    for item in scene.live_props:
        if item.index == wheel_index:
            wheel = item
    assert(not wheel.is_empty())
    assert(wheel.textures.size() == 8 and wheel.total == 880)
    var first: int = wheel.frame
    var pos: Vector2 = wheel.sprite.position
    var offset: Vector2 = wheel.sprite.offset
    var depth: int = wheel.sprite.z_index
    var seen: Dictionary = {}
    var samples := 0
    while seen.size() < 8 and samples < 150:
        await create_timer(0.04).timeout
        var f: int = wheel.frame
        assert(wheel.sprite.texture == wheel.textures[f])
        assert(wheel.sprite.position == pos and wheel.sprite.offset == offset and wheel.sprite.z_index == depth)
        assert(wheel.sprite.texture.get_width() == 72 and wheel.sprite.texture.get_height() == 64)
        seen[f] = true
        samples += 1
    assert(seen.size() == 8)
    var current: int = wheel.frame
    var looped := false
    for i in range(80):
        await create_timer(0.04).timeout
        if wheel.frame < current:
            looped = true
            break
        current = wheel.frame
    assert(looped)
    print(JSON.stringify({"engine":"Godot","automaticFrames":seen.keys(),"loopObserved":looped,"position":[pos.x,pos.y],"offset":[offset.x,offset.y],"depth":depth,"firstFrame":first,"samples":samples}))
    quit()
