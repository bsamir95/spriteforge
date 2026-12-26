extends SceneTree
func _initialize() -> void:
    call_deferred("probe")
func probe() -> void:
    var scene = load("res://scene-main.tscn").instantiate()
    root.add_child(scene)
    await process_frame
    scene.test_mode = true
    assert(scene.live_props.size() == 2)
    var root_entries = scene.blockers.filter(func(e): return e.label.begins_with("prop "))
    assert(root_entries.size() == 1)
    var entry = root_entries[0]
    assert(entry.rect == Rect2(106,139,12,10))
    var first = scene.live_props[0].frame
    var old_sprite = scene.live_props[0].sprite
    var old_pos = old_sprite.position
    var old_offset = old_sprite.offset
    var delta: Vector2 = await scene.step(Vector2(88,144),Vector2.RIGHT,24)
    assert(scene.collisions.has(entry.body))
    assert(delta.x < 14)
    assert(scene.live_props[0].frame != first)
    assert(entry.rect == Rect2(106,139,12,10))
    assert(old_sprite.position == old_pos and old_sprite.offset == old_offset)
    var pass_delta: Vector2 = await scene.step(Vector2(166,144),Vector2.RIGHT,32)
    assert(pass_delta.x > 30)
    assert(not scene.collisions.has(entry.body))
    print("PASS root collision fixed while frame advanced %s, decorative twin pass-through %s" % [delta,pass_delta])
    quit()
