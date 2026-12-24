extends SceneTree
# Exercise the exported runtime through the registered F action and native
# directional actions, not by directly invoking start_player_carry().
var main: Node
var player: CharacterBody2D
var sprite: AnimatedSprite2D
var crate: Sprite2D
var events: Array = []
var data: Dictionary
func _initialize() -> void:
    verify.call_deferred()
func ok(condition: bool, reason: String) -> bool:
    if not condition:
        push_error(reason)
        quit(1)
    return condition
func ticks(n: int) -> void:
    for i in range(n):
        await physics_frame
        await process_frame
func tap_f() -> void:
    Input.action_press(&"spriteforge_carry")
    await ticks(2)
    Input.action_release(&"spriteforge_carry")
    await ticks(2)
func dir(action: StringName, on: bool) -> void:
    if on: Input.action_press(action)
    else: Input.action_release(action)
func pos(v: Vector2) -> Array:
    return [v.x,v.y]
func event_names() -> Array:
    return events.map(func(v): return v.event)
func observe_action(state: StringName, tag: String, final: StringName, start: Vector2) -> Dictionary:
    var seen := {}
    var visibility := {}
    var frames: Array = data.player.views.down[tag]
    for i in range(240):
        await ticks(1)
        if main.carry_state == final: break
        if not ok(player.position.distance_to(start)<0.0001,"Move during "+tag): return {}
        if not ok(main.carry_state==state,"Unexpected state during "+tag): return {}
        if not ok(String(sprite.animation)=="down_"+tag,"Wrong action animation "+tag): return {}
        var frame := sprite.frame
        seen[frame]=true
        # Exercise directional input across early action frames, then release
        # before natural completion; movement may legitimately resume after.
        if frame >= 1: dir(&"ui_down",false)
        var row: Dictionary=frames[frame]
        if not ok(crate.visible == (row.ownership=="world"),"Ownership mismatch "+tag+" frame "+str(frame)): return {}
        visibility[str(frame)]=crate.visible
    if not ok(main.carry_state==final,"Action timeout "+tag): return {}
    # tap_f consumed four ticks but first frame duration is >4 ticks.
    if not ok(seen.size()==frames.size(),"Skipped "+tag+" frame(s) "+str(seen.keys())): return {}
    return {"frames":seen.keys(),"visible":visibility,"movementLocked":true,"final":String(final)}
func verify() -> void:
    main=load("res://scene-main.tscn").instantiate()
    root.add_child(main)
    data=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    player=main.player
    sprite=main.player_sprite
    crate=main.carry_prop
    var initial: Vector2=main.spawn
    var origin: Vector2=crate.position
    var count: int=main.props.size()
    if not ok(InputMap.has_action(&"spriteforge_carry"),"Carry action missing"): return
    if not ok(InputMap.action_get_events(&"spriteforge_carry").any(func(v):return v is InputEventKey and v.physical_keycode==KEY_F),"Carry action not mapped to physical F"): return
    main.player_frame_event.connect(func(event: String,facing: StringName,clip: StringName,index: int):
        events.append({"event":event,"facing":String(facing),"clip":String(clip),"frame":index,"worldVisible":crate.visible,"object":[crate.position.x,crate.position.y]}))
    await ticks(2)
    if not ok(main.carry_state==&"world" and crate.visible and origin==initial+Vector2(0,2) and count==13,"Initial ownership"): return

    # Unheld invalid facing at exact actor/prop contact.
    dir(&"ui_right",true)
    await ticks(4)
    dir(&"ui_right",false)
    player.position=initial
    await ticks(2)
    if not ok(main.player_facing==&"right","Facing probe didn't change"): return
    await tap_f()
    if not ok(main.carry_state==&"world" and crate.visible and events.is_empty(),"Picked from unsupported facing"): return

    # Front-facing but misaligned by 3 native pixels.
    dir(&"ui_down",true)
    await ticks(4)
    dir(&"ui_down",false)
    player.position=initial+Vector2(3,0)
    await ticks(2)
    await tap_f()
    if not ok(main.carry_state==&"world" and crate.position==origin and crate.visible and events.is_empty(),"Picked from wrong ground point"): return
    player.position=initial
    await ticks(2)
    if not ok(main.player_facing==&"down","Expected restored front facing"): return

    await tap_f()
    if not ok(main.carry_state==&"picking" and crate.visible and player.position==initial,"Pickup start/snap"): return
    # Repeat F during pickup is ignored; held arrow cannot move while picking.
    await tap_f()
    dir(&"ui_down",true)
    var pickup: Dictionary=await observe_action(&"picking","floor-pickup",&"held",initial)
    dir(&"ui_down",false)
    if pickup.is_empty(): return
    await ticks(2)
    if not ok(not crate.visible and main.props.size()==count and String(sprite.animation)=="down_carry-idle","Held ownership/idle"):return
    if not ok(event_names()==["crate_grasp","crate_lifted"],"Pickup event sequence "+str(events)):return
    if not ok(not events[0].worldVisible and not events[1].worldVisible,"World crate still visible at grasp/lift"):return

    # Unsupported held turns or backward motion are refused.
    for action: StringName in [&"ui_right",&"ui_left",&"ui_up"]:
        var previous:=player.position
        dir(action,true)
        await ticks(8)
        dir(action,false)
        await ticks(2)
        if not ok(player.position==previous and main.player_facing==&"down" and String(sprite.animation)=="down_carry-idle","Unsupported held direction "+String(action)):return
    var previous:=player.position
    dir(&"ui_down",true)
    dir(&"ui_right",true)
    await ticks(8)
    dir(&"ui_down",false)
    dir(&"ui_right",false)
    await ticks(2)
    if not ok(player.position==previous and main.player_facing==&"down","Held diagonal moved"):return

    # Downward carry movement uses carrySpeed*walkProjectionY, never Run.
    var walk_begin:=player.position
    var seen := {}
    var per_step := INF
    var before:=player.position
    dir(&"spriteforge_run",true)
    dir(&"ui_down",true)
    for i in range(90):
        await ticks(1)
        if not ok(main.carry_state==&"held" and not crate.visible and main.player_facing==&"down","Carry locomotion ownership"):return
        if String(sprite.animation)=="down_carry-walk": seen[sprite.frame]=true
        var dy:=player.position.y-before.y
        if dy>0.00001: per_step=minf(per_step,dy)
        before=player.position
    dir(&"ui_down",false)
    dir(&"spriteforge_run",false)
    await ticks(2)
    var walk_end:=player.position
    var expected_speed: float=data.player.carry.carrySpeed * data.player.walkProjectionY
    if not ok(seen.size()==8 and absf(per_step*Engine.physics_ticks_per_second-expected_speed)<0.04 and walk_end.y>walk_begin.y,"Carry Walk duration/speed"):return
    if not ok(String(sprite.animation)=="down_carry-idle" and absf(walk_end.x-walk_begin.x)<0.0001,"Held stop"):return

    # QA-only position injection tests invalid drop geometry without needing
    # an unreachable actor teleport in gameplay. No direct action call.
    # This fractional position is clear for the circular actor, but the
    # integer-snapped crate corner intersects the well AABB by one pixel.
    player.position=Vector2(126.6,225.4)
    await ticks(2)
    if not ok(player.position.distance_to(Vector2(126.6,225.4))<0.02,"Blocked drop probe unexpectedly depenetrated"):return
    await tap_f()
    if not ok(main.carry_state==&"held" and not crate.visible and events.size()==2,"Accepted blocked drop"):return
    # F sampled before physics recovery of intentionally injected edge
    # probe; the real input path must reject the native out-of-bounds crop.
    player.position=Vector2(2,100)
    await tap_f()
    if not ok(main.carry_state==&"held" and not crate.visible and events.size()==2,"Accepted out-of-bounds drop"):return
    player.position=walk_end
    await ticks(2)
    var drop_target:=player.position.round()+Vector2(0,2)
    if not ok(drop_target!=origin,"Drop point must differ from pickup"):return
    await tap_f()
    if not ok(main.carry_state==&"putting" and not crate.visible,"Putdown start"):return
    await tap_f()
    dir(&"ui_down",true)
    var putdown: Dictionary=await observe_action(&"putting","floor-putdown",&"world",walk_end)
    dir(&"ui_down",false)
    if putdown.is_empty():return
    await ticks(2)
    if not ok(crate.visible and crate.position==drop_target and main.props.size()==count and String(sprite.animation)=="down_idle","Release placement/duplication"):return
    if not ok(event_names()==["crate_grasp","crate_lifted","crate_grounded","crate_release"],"Wrong total events "+str(events)):return
    if not ok(not events[2].worldVisible and events[3].worldVisible and events[3].object==pos(drop_target),"Release transition visibility/position"):return

    # Pick the same dropped object again, then release at the same point;
    # no duplicated prop node or stray event after natural completion.
    await tap_f()
    var second: Dictionary=await observe_action(&"picking","floor-pickup",&"held",walk_end)
    if second.is_empty(): return
    # Actual player movement eventually meets the native tree collision at
    # x=46, y=235, where a blocked input must not animate walking in place.
    dir(&"ui_down",true)
    await ticks(700)
    var blocked_at:=player.position
    await ticks(15)
    if not ok(player.position.distance_to(blocked_at)<0.02 and absf(blocked_at.y-223.9253)<0.2 and String(sprite.animation)=="down_carry-idle","Held physical collision or blocked idle"):return
    dir(&"ui_down",false)
    await ticks(2)
    var second_drop:=player.position.round()+Vector2(0,2)
    var last_actor:=player.position
    await tap_f()
    var again: Dictionary=await observe_action(&"putting","floor-putdown",&"world",last_actor)
    if again.is_empty(): return
    await ticks(12)
    var expected_events:=["crate_grasp","crate_lifted","crate_grounded","crate_release","crate_grasp","crate_lifted","crate_grounded","crate_release"]
    if not ok(crate.visible and crate.position==second_drop and main.props.size()==count and event_names()==expected_events,"Round-two ownership/events"):return
    var report: Dictionary={"actualGodot":true,"registeredFAction":true,"inputActions":true,"notOSKeyboard":true,"initialActor":pos(initial),"initialCrate":pos(origin),"dropTarget":pos(drop_target),"invalidFacingRejected":true,"misalignedRejected":true,"unsupportedHeldMovementRejected":true,"blockedDropRejected":true,"outOfBoundsDropRejected":true,"pickup":pickup,"putdown":putdown,"walkFrames":seen.keys(),"projectedCarrySpeed":expected_speed,"measuredSpeed":per_step*Engine.physics_ticks_per_second,"walkDistance":walk_end.y-walk_begin.y,"originalPropsCount":count,"finalPropsCount":main.props.size(),"events":events,"repickAndRelease":true,"actualHeldCollision":pos(blocked_at),"collisionDropTarget":pos(second_drop),"worldCrateCount":1}
    var file:=FileAccess.open("res://carry-runtime-proof.json",FileAccess.WRITE)
    file.store_string(JSON.stringify(report,"\t"))
    file.close()
    print("PASS actual native carry F action, all pickup/putdown/walk frames, projected speed, invalid inputs, 2 round trips")
    quit()
