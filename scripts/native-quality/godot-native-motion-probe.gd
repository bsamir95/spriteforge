extends SceneTree

func _initialize() -> void:
    call_deferred("_probe")

func _probe() -> void:
    var packed := load("res://scene-main.tscn") as PackedScene
    if packed == null:
        printerr("Scene resource missing")
        quit(1)
        return
    var scene := packed.instantiate()
    root.add_child(scene)
    await process_frame
    if scene.player == null or scene.walk_speed <= 0 or not scene.point_clear(scene.spawn, scene.RADIUS):
        printerr("Scene initialization failed")
        quit(1)
        return
    # Test only the shipped runtime's real physics, with a duration derived
    # from the authored speed rather than the old fixed 10-tick assertion.
    scene.test_mode = true
    var frames: int = clampi(ceili(15.0 * Engine.physics_ticks_per_second / scene.walk_speed), 10, 360)
    var displacement := Vector2.ZERO
    for direction in [Vector2.RIGHT, Vector2.LEFT, Vector2.DOWN, Vector2.UP]:
        var delta: Vector2 = await scene.step(scene.spawn, direction, frames)
        if delta.dot(direction) > 3.0:
            displacement = delta
            break
    if displacement.length() <= 3.0:
        printerr("No real movement from spawn")
        quit(1)
        return
    var reached := false
    for entry in scene.blockers:
        if not str(entry.label).begins_with("prop "):
            continue
        var box: Rect2 = entry.rect
        for direction in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]:
            var reach: float = box.size.x / 2.0 if direction.x != 0 else box.size.y / 2.0
            var start: Vector2 = box.get_center() - direction * (reach + scene.RADIUS + 6.0)
            if not scene.point_clear(start, scene.RADIUS):
                continue
            var collision_frames: int = clampi(ceili(12.0 * Engine.physics_ticks_per_second / (scene.walk_speed * (scene.walk_projection_y if direction.y != 0 else 1.0))), 10, 600)
            var delta: Vector2 = await scene.step(start, direction, collision_frames)
            if scene.collisions.has(entry.body) and delta.dot(direction) > 0.5 and delta.dot(direction) < 10.0:
                reached = true
                break
        if reached:
            break
    if not reached:
        printerr("No prop collision verified")
        quit(1)
        return
    print(JSON.stringify({"walkSpeed":scene.walk_speed,"walkProjectionY":scene.walk_projection_y,"moveFrames":frames,"move":[displacement.x,displacement.y],"props":scene.props.size(),"blockers":scene.blockers.size(),"propCollision":reached}))
    quit(0)
