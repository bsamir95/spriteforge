extends SceneTree
func _initialize() -> void: verify.call_deferred()
func ok(condition: bool, message: String) -> bool:
    if not condition:
        push_error(message)
        quit(1)
    return condition
func verify() -> void:
    var main = load("res://scene-main.tscn").instantiate()
    root.add_child(main)
    main.test_mode=true
    var data: Dictionary=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var speed: float=data.player.runSpeed
    var walk_speed: float=data.player.walkSpeed
    var projection: float=data.player.walkProjectionY
    var player: CharacterBody2D=main.player
    var sprite: AnimatedSprite2D=main.player_sprite
    if not ok(InputMap.has_action(&"spriteforge_run"),"Run input missing"): return
    var probes := [["right",Vector2.RIGHT,Vector2(175,164)],["left",Vector2.LEFT,Vector2(320,164)],["down",Vector2.DOWN,Vector2(244,137)],["up",Vector2.UP,Vector2(244,286)],["down-right",Vector2(1,1),Vector2(244,145)],["down-left",Vector2(-1,1),Vector2(244,145)],["up-right",Vector2(1,-1),Vector2(244,183)],["up-left",Vector2(-1,-1),Vector2(244,183)]]
    var total := 0
    for probe: Array in probes:
        var facing: String=probe[0]
        var direction: Vector2=probe[1]
        var initial: Vector2=probe[2]
        main.test_direction=Vector2.ZERO
        player.position=initial
        Input.action_press(&"spriteforge_run")
        await main.tick_many(2)
        if not ok(String(sprite.animation).ends_with("_idle"),"Shift alone must stay idle"):return
        main.test_direction=direction
        var seen := {}
        var sx:=INF
        var sy:=INF
        var current:=player.position
        for i in range(64):
            await physics_frame
            await process_frame
            if sprite.animation==StringName(facing+"_run"): seen[sprite.frame]=true
            var delta:=player.position-current
            current=player.position
            if absf(delta.x)>0.001:sx=minf(sx,absf(delta.x))
            if absf(delta.y)>0.001:sy=minf(sy,absf(delta.y))
        var expected:=direction.normalized()*speed*Vector2(1,projection)
        if not ok(seen.size()==data.player.views[facing].run.size(),"Missing Run playback frame "+facing):return
        if absf(expected.x)>0 and not ok(absf(sx*Engine.physics_ticks_per_second-absf(expected.x))<0.04,"Run x speed "+facing):return
        if absf(expected.y)>0 and not ok(absf(sy*Engine.physics_ticks_per_second-absf(expected.y))<0.04,"Run y speed "+facing):return
        Input.action_release(&"spriteforge_run")
        await main.tick_many(2)
        if not ok(sprite.animation==StringName(facing+"_walk"),"Release Shift did not return Walk "+facing):return
        var expected_walk:=direction.normalized()*walk_speed*Vector2(1,projection)
        if not ok(player.velocity.distance_to(expected_walk)<0.001,"Walk velocity changed "+facing):return
        main.test_direction=Vector2.ZERO
        await main.tick_many(2)
        if not ok(sprite.animation==StringName(facing+"_idle"),"Stop did not return Idle "+facing):return
        total+=seen.size()
        print("PASS Run ",facing," frames=",seen.size()," velocity=",expected," Shift release Walk and Idle")
    player.position=Vector2(146,171)
    await main.tick_many(2)
    main.collisions.clear()
    main.test_direction=Vector2.DOWN
    Input.action_press(&"spriteforge_run")
    await main.tick_many(135)
    var stop:=player.position.y
    if not ok(absf(stop-193.0)<0.5 and main.collisions.size()>0,"Run well collision "+str(stop)):return
    if not ok(String(sprite.animation).ends_with("_idle"),"Fully blocked run should display Idle"):return
    Input.action_release(&"spriteforge_run")
    main.test_direction=Vector2.ZERO
    print("PASS Run collision y=",stop," / 8 directions / ",total," actual Run frame positions")
    quit()
