extends SceneTree
func _initialize() -> void:
    verify.call_deferred()
func require_ok(condition: bool, message: String) -> bool:
    if not condition:
        push_error(message)
        quit(1)
    return condition
func verify() -> void:
    var packed := load("res://scene-main.tscn") as PackedScene
    var main = packed.instantiate()
    root.add_child(main)
    main.test_mode = true
    var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var speed: float = data.player.get("walkSpeed",108.0)
    var projection_y: float = data.player.get("walkProjectionY",1.0)
    var player: CharacterBody2D = main.player
    var sprite: AnimatedSprite2D = main.player_sprite
    var terrain: TileMapLayer = main.get_node("Terrain") as TileMapLayer
    if not require_ok(terrain != null and terrain.get_used_cells().size()==120 and main.props.size()==12 and main.world.y_sort_enabled and player.get_parent()==main.world,"Native scene mismatch"): return
    var probes := [["right",Vector2.RIGHT,Vector2(175,164)],["left",Vector2.LEFT,Vector2(320,164)],["down",Vector2.DOWN,Vector2(244,137)],["up",Vector2.UP,Vector2(244,286)]]
    if data.player.get("directionMode","four")=="eight":
        probes.append_array([["down-right",Vector2(1,1),Vector2(244,145)],["down-left",Vector2(-1,1),Vector2(244,145)],["up-right",Vector2(1,-1),Vector2(244,183)],["up-left",Vector2(-1,-1),Vector2(244,183)]])
    var total := 0
    for probe: Array in probes:
        var direction: Vector2 = probe[1]
        var facing: String = probe[0]
        var initial: Vector2 = probe[2]
        main.test_direction = Vector2.ZERO
        player.position = initial
        await main.tick_many(2)
        var walk := StringName(facing+"_walk")
        var idle := StringName(facing+"_idle")
        var observed := {}
        main.test_direction = direction
        var count := 0
        var last := player.position
        var min_step := INF
        var min_step_x := INF
        var min_step_y := INF
        for i in range(80):
            await physics_frame
            await process_frame
            if sprite.animation==walk:
                observed[sprite.frame]=true
                count+=1
            var delta := player.position-last
            var step := delta.dot(direction.normalized())
            if absf(delta.x)>0.001: min_step_x=minf(min_step_x,absf(delta.x))
            if absf(delta.y)>0.001: min_step_y=minf(min_step_y,absf(delta.y))
            if step>0.001: min_step=minf(min_step,step)
            last=player.position
        main.test_direction=Vector2.ZERO
        await main.tick_many(2)
        if not require_ok(sprite.animation==idle and count>0 and player.position.distance_to(initial)>1.0,"Directional state failed "+facing): return
        var expected_vector := direction.normalized()*speed*Vector2(1.0,projection_y)
        if absf(direction.x)>0 and not require_ok(absf(min_step_x*Engine.physics_ticks_per_second-absf(expected_vector.x))<0.03,"Runtime X speed mismatch "+facing):return
        if absf(direction.y)>0 and not require_ok(absf(min_step_y*Engine.physics_ticks_per_second-absf(expected_vector.y))<0.03,"Runtime Y speed mismatch "+facing):return
        if not require_ok(sprite.sprite_frames.get_frame_count(walk)==data.player.views[facing].walk.size(),"Walk/hold count mismatch "+facing):return
        if data.player.has("walkProjectionY") and not require_ok(observed.size()==data.player.views[facing].walk.size(),"Missed projected walk frame "+facing):return
        total+=observed.size()
        print("PASS ",facing," walk→idle ",count," observed physics samples, ",observed.size()," distinct positions, projected velocity=",expected_vector)
    main.test_direction=Vector2.ZERO
    player.position=Vector2(146,171)
    await main.tick_many(2)
    main.collisions.clear()
    main.test_direction=Vector2.DOWN
    await main.tick_many(maxi(100,ceili(22.5/(speed*projection_y)*Engine.physics_ticks_per_second)+10))
    main.test_direction=Vector2.ZERO
    var stop:=player.position.y
    if not require_ok(absf(stop-193.0)<0.5 and main.collisions.size()>0,"Well collision mismatch "+str(stop)):return
    print("PASS physical well collision stop y=",stop)
    print("PASS native scene ",terrain.get_used_cells().size()," TileMapLayer cells, ",main.props.size()," props, player Y-sort, explicit speed, ",probes.size()," directional animation states, ",total," observed frame positions")
    quit()
