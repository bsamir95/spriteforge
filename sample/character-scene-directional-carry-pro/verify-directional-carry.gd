extends SceneTree
var main: Node
var player: CharacterBody2D
var sprite: AnimatedSprite2D
var crate: Sprite2D
var events: Array = []
var data: Dictionary
var count: int
var crate_id: int
func _initialize() -> void: verify.call_deferred()
func ok(condition: bool, reason: String) -> bool:
    if not condition:
        push_error(reason)
        quit(1)
    return condition
func ticks(n: int) -> void:
    for i in range(n):
        await physics_frame
        await process_frame
func key(action: StringName, on: bool) -> void:
    if on: Input.action_press(action)
    else: Input.action_release(action)
func tap_f() -> void:
    key(&"spriteforge_carry",true)
    await ticks(2)
    key(&"spriteforge_carry",false)
    await ticks(2)
func xy(v: Vector2) -> Array: return [v.x,v.y]
func point(values: Array) -> Vector2: return Vector2(values[0],values[1])
func offset(face: StringName) -> Vector2: return point(data.player.carry.variants[face].floorOffset)
func anchor(face: StringName) -> Vector2: return point(data.player.carry.variants[face].objectAnchor)
func world_exact(face: StringName) -> bool:
    var profile: Dictionary=main.carry_profiles[face]
    var expected: Dictionary=data.player.carry.variants[face]
    return crate.get_instance_id()==crate_id and main.props.size()==count and main.carry_world_facing==face and crate.texture==profile.texture and crate.offset==-anchor(face) and crate.texture.get_size()==Vector2(expected.width,expected.height)
func steer(action: StringName, face: StringName) -> bool:
    key(action,true)
    await ticks(5)
    key(action,false)
    await ticks(2)
    return ok(main.player_facing==face,"Steer failed "+String(face))
func reject_facing(action: StringName, face: StringName, world_face: StringName, hypothetical: Vector2) -> bool:
    if not await steer(action,face): return false
    player.position=hypothetical
    await ticks(2)
    var before:=events.size()
    await tap_f()
    return ok(main.carry_state==&"world" and crate.visible and world_exact(world_face) and events.size()==before,"Invalid orientation accepted "+String(face))
func action(tag: String, face: StringName, phase: StringName, final: StringName) -> Dictionary:
    var start:=player.position
    var old_world: StringName=main.carry_world_facing
    var old_pos:=crate.position
    var target:=start.round()+offset(face)
    var n:=events.size()
    await tap_f()
    if not ok(main.carry_state==phase and main.carry_action_facing==face and player.position.distance_to(start)<.0001,"Action start/snap "+tag+" "+String(face)):return {}
    # Explicit second F and opposite direction while locked.
    await tap_f()
    var opposing: StringName=&"ui_right" if face==&"left" else &"ui_left"
    key(opposing,true)
    var seen:={}
    var snapshots:={}
    var rows: Array=data.player.views[face][tag]
    for i in range(240):
        await ticks(1)
        if main.carry_state==final: break
        if not ok(main.carry_state==phase and main.carry_action_facing==face and main.player_facing==face and player.position.distance_to(start)<.0001,"Action lock/facing "+tag):return {}
        if not ok(String(sprite.animation)==String(face)+"_"+tag,"Wrong authored animation "+tag):return {}
        var k:=sprite.frame
        seen[k]=true
        if k>=1: key(opposing,false)
        var ownership: String=rows[k].ownership
        if not ok(crate.visible==(ownership=="world"),"World ownership "+tag+" "+str(k)):return {}
        var rotated:=tag=="floor-putdown" and ownership=="world"
        if not ok(world_exact(face if rotated else old_world) and crate.position==(target if rotated else old_pos),"World projection changed before release "+tag+" "+str(k)):return {}
        snapshots[str(k)]={"visible":crate.visible,"worldFacing":String(main.carry_world_facing),"object":xy(crate.position)}
    key(opposing,false)
    await ticks(2)
    if not ok(main.carry_state==final and player.position.distance_to(start)<.0001 and seen.size()==rows.size(),"Incomplete action "+tag+" frames "+str(seen.keys())):return {}
    var expected_events:=["crate_grasp","crate_lifted"] if tag=="floor-pickup" else ["crate_grounded","crate_release"]
    var actual:=events.slice(n)
    if not ok(actual.size()==2 and actual.map(func(v):return v.event)==expected_events and actual.all(func(v):return v.facing==String(face)),"Action events/facing "+tag):return {}
    if final==&"held":
        if not ok(not crate.visible and world_exact(old_world) and crate.position==old_pos and String(sprite.animation)==String(face)+"_carry-idle","Held transition unmapped"):return {}
    elif not ok(crate.visible and world_exact(face) and crate.position==target and String(sprite.animation)==String(face)+"_idle","Putdown release projection"):return {}
    return {"tag":tag,"facing":String(face),"frames":seen.keys(),"worldBefore":String(old_world),"worldAfter":String(main.carry_world_facing),"startActor":xy(start),"dropTarget":xy(target),"ownership":snapshots,"movementLocked":true}
func held_move(action_key: StringName, face: StringName, direction: Vector2) -> Dictionary:
    var original:=player.position
    var before:=player.position
    var old_world: StringName=main.carry_world_facing
    var seen:={}
    var minimum:=INF
    key(&"spriteforge_run",true)
    key(action_key,true)
    for i in range(85):
        await ticks(1)
        if not ok(main.carry_state==&"held" and not crate.visible and world_exact(old_world),"Held projection changed while turning"):return {}
        if sprite.animation==StringName(String(face)+"_carry-walk"):seen[sprite.frame]=true
        var step: float=(player.position-before).dot(direction)
        if step>.00001:minimum=minf(minimum,step)
        before=player.position
    key(action_key,false)
    key(&"spriteforge_run",false)
    await ticks(2)
    var speed: float=data.player.carry.carrySpeed*(data.player.walkProjectionY if face==&"down" else 1.0)
    var measured:=minimum*Engine.physics_ticks_per_second
    if not ok(seen.size()==8 and absf(speed-measured)<.05 and main.player_facing==face and String(sprite.animation)==String(face)+"_carry-idle","Held movement speed/frames "+String(face)):return {}
    return {"facing":String(face),"frames":seen.keys(),"speed":measured,"expectedSpeed":speed,"start":xy(original),"end":xy(player.position),"worldFacingUnchanged":String(old_world)}
func reject_drop(probe: Vector2, face: StringName) -> bool:
    var n:=events.size()
    var old_world: StringName=main.carry_world_facing
    player.position=probe
    await ticks(2)
    if not ok(player.position.distance_to(probe)<.02,"Drop probe depenetrated"):return false
    await tap_f()
    return ok(main.carry_state==&"held" and not crate.visible and world_exact(old_world) and events.size()==n,"Invalid directional drop accepted "+String(face)+" at "+str(probe))
func side_collision(probe: Vector2, action_key: StringName, face: StringName, expected_x: float) -> Dictionary:
    player.position=probe
    await ticks(2)
    key(action_key,true)
    await ticks(100)
    var stuck:=player.position
    await ticks(15)
    if not ok(absf(stuck.x-expected_x)<.3 and player.position.distance_to(stuck)<.02 and String(sprite.animation)==String(face)+"_carry-idle","Actual held collision "+String(face)+str(stuck)):return {}
    key(action_key,false);await ticks(2)
    return {"facing":String(face),"position":xy(stuck),"blockedIdle":true}
func verify() -> void:
    main=load("res://scene-main.tscn").instantiate()
    root.add_child(main)
    data=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    player=main.player;sprite=main.player_sprite;crate=main.carry_prop;count=main.props.size();crate_id=crate.get_instance_id()
    var initial: Vector2=main.spawn
    var origin:=crate.position
    if not ok(InputMap.has_action(&"spriteforge_carry") and InputMap.action_get_events(&"spriteforge_carry").any(func(v):return v is InputEventKey and v.physical_keycode==KEY_F),"Registered F input missing"):return
    main.player_frame_event.connect(func(event: String,face: StringName,clip: StringName,index: int):
        events.append({"event":event,"facing":String(face),"clip":String(clip),"frame":index,"worldFacing":String(main.carry_world_facing),"visible":crate.visible,"object":xy(crate.position)}))
    await ticks(2)
    if not ok(count==13 and world_exact(&"down") and crate.visible and origin==initial+offset(&"down"),"Initial world crate"):return
    # Exact hypothetical right approach to a front ground crate must reject
    # solely because orientation differs, not merely because actor is far.
    if not await reject_facing(&"ui_right",&"right",&"down",origin-offset(&"right")):return
    if not await steer(&"ui_down",&"down"):return
    player.position=initial+Vector2(3,0);await ticks(2);await tap_f()
    if not ok(main.carry_state==&"world" and events.is_empty(),"Misaligned front pickup"):return
    player.position=initial;await ticks(2)
    var actions:Array=[]
    var walks:Array=[]
    var collisions:Array=[]
    var r:=await action("floor-pickup",&"down",&"picking",&"held");if r.is_empty():return
    actions.append(r)
    r=await held_move(&"ui_left",&"left",Vector2.LEFT);if r.is_empty():return
    walks.append(r)
    var open_left:=player.position
    var unsupported_before:=player.position
    key(&"ui_up",true);await ticks(8);key(&"ui_up",false)
    key(&"ui_right",true);key(&"ui_down",true);await ticks(8);key(&"ui_right",false);key(&"ui_down",false);await ticks(2)
    if not ok(player.position==unsupported_before and main.player_facing==&"left" and String(sprite.animation)=="left_carry-idle","Unsupported held direction/diagonal"):return
    if not await reject_drop(Vector2(170,210),&"left"):return
    if not await reject_drop(Vector2(8,100),&"left"):return
    var c:=await side_collision(Vector2(170,210),&"ui_left",&"left",166.0);if c.is_empty():return
    collisions.append(c)
    player.position=open_left;await ticks(2)
    r=await action("floor-putdown",&"left",&"putting",&"world");if r.is_empty():return
    actions.append(r)
    var left_pos:=crate.position
    if not await reject_facing(&"ui_right",&"right",&"left",left_pos-offset(&"right")):return
    if not await steer(&"ui_left",&"left"):return
    player.position=left_pos-offset(&"left")+Vector2(3,0);await ticks(2);await tap_f()
    if not ok(main.carry_state==&"world" and events.size()==4 and world_exact(&"left"),"Misaligned left pickup accepted"):return
    player.position=left_pos-offset(&"left");await ticks(2)
    r=await action("floor-pickup",&"left",&"picking",&"held");if r.is_empty():return
    actions.append(r)
    r=await held_move(&"ui_right",&"right",Vector2.RIGHT);if r.is_empty():return
    walks.append(r)
    var open_right:=player.position
    if not await reject_drop(Vector2(122,210),&"right"):return
    if not await reject_drop(Vector2(data.width-8,100),&"right"):return
    c=await side_collision(Vector2(122,210),&"ui_right",&"right",126.0);if c.is_empty():return
    collisions.append(c)
    player.position=open_right;await ticks(2)
    r=await action("floor-putdown",&"right",&"putting",&"world");if r.is_empty():return
    actions.append(r)
    var right_pos:=crate.position
    if not await reject_facing(&"ui_left",&"left",&"right",right_pos-offset(&"left")):return
    if not await steer(&"ui_right",&"right"):return
    player.position=right_pos-offset(&"right");await ticks(2)
    r=await action("floor-pickup",&"right",&"picking",&"held");if r.is_empty():return
    actions.append(r)
    r=await held_move(&"ui_down",&"down",Vector2.DOWN);if r.is_empty():return
    walks.append(r)
    r=await action("floor-putdown",&"down",&"putting",&"world");if r.is_empty():return
    actions.append(r)
    await ticks(12)
    var expected_events:Array=[]
    for i in range(3):expected_events.append_array(["crate_grasp","crate_lifted","crate_grounded","crate_release"])
    if not ok(world_exact(&"down") and crate.visible and events.map(func(v):return v.event)==expected_events and main.props.count(crate)==1,"Final event sequence/prop identity"):return
    var result={"actualGodot":true,"registeredFAction":true,"inputActions":true,"notOSKeyboard":true,"actions":actions,"walks":walks,"collision":collisions,"initialCrate":xy(origin),"finalCrate":xy(crate.position),"finalWorldFacing":"down","samePropNode":true,"propCount":count,"events":events,"invalidOrientationRejected":true,"misalignedRejected":true,"unsupportedHeldUpDiagonalRejected":true,"sideAabbAndBoundsRejected":true}
    var file:=FileAccess.open("res://directional-carry-runtime-proof.json",FileAccess.WRITE)
    file.store_string(JSON.stringify(result,"\t"));file.close()
    print("PASS actual three-direction Godot F, exact orientation swaps, all pickup/putdown/walk frames, side collision, three round trips")
    quit()
