extends SceneTree
# Actual exported Godot scene. Input through E/R action mapping; no direct
# invocation of start_player_field or mutation of field cell state.
var main: Node
var player: CharacterBody2D
var sprite: AnimatedSprite2D
var events:Array=[]
var data:Dictionary
const CELL:=Vector2i(3,4)
func _initialize() -> void: verify.call_deferred()
func ok(condition:bool,reason:String)->bool:
    if not condition:
        push_error(reason);quit(1)
    return condition
func ticks(n:int)->void:
    for i in range(n):
        await physics_frame;await process_frame
func key(action:StringName,on:bool)->void:
    if on:Input.action_press(action)
    else:Input.action_release(action)
func tap(action:StringName)->void:
    key(action,true);await ticks(2);key(action,false);await ticks(2)
func xy(p:Vector2)->Array:return [p.x,p.y]
func state()->StringName:return main.field_cells.get(CELL,&"missing")
func steer(input:StringName,facing:StringName)->bool:
    key(input,true);await ticks(3);key(input,false);await ticks(2)
    return ok(main.player_facing==facing,"Steer "+String(facing))
func reject(input:StringName,expected:StringName)->bool:
    var count:=events.size()
    var before:=player.position
    await tap(input)
    return ok(not main.field_active and state()==expected and events.size()==count and player.position.distance_to(before)<.02,"Invalid field input accepted "+String(input)+" state "+String(expected))
func texture_exact(expected:StringName)->bool:
    if expected==&"bare":return not main.field_overlays.has(CELL)
    if not main.field_overlays.has(CELL):return false
    var overlay:Sprite2D=main.field_overlays[CELL]
    if overlay==null or not overlay.visible or overlay.centered or overlay.position!=Vector2(CELL*32) or overlay.get_parent()!=main.field_layer:return false
    if main.field_layer.get_parent()!=main.world.get_parent() or main.field_layer.get_index()>=main.world.get_index():return false
    var actual:Image=overlay.texture.get_image()
    var expected_image:=Image.new()
    var file: String = data.player.field.dugImage if expected==&"dug" else data.player.field.wetImage
    if expected_image.load_png_from_buffer(FileAccess.get_file_as_bytes("res://"+file))!=OK:return false
    actual.convert(Image.FORMAT_RGBA8);expected_image.convert(Image.FORMAT_RGBA8)
    return actual.get_size()==Vector2i(32,32) and actual.get_data()==expected_image.get_data()
func action(tag:StringName,face:StringName,before_state:StringName,after_state:StringName)->Dictionary:
    var input:StringName=&"spriteforge_field_dig" if tag==&"dig" else &"spriteforge_field_water"
    var opposite_input:StringName=&"spriteforge_field_water" if tag==&"dig" else &"spriteforge_field_dig"
    var start:=player.position
    var n:=events.size()
    await tap(input)
    if not ok(main.field_active and main.field_action==tag and main.field_action_facing==face and main.field_target==CELL and state()==before_state,"Field action start or premature mutation "+String(tag)):return {}
    # An additional E/R and movement while one shot is active cannot alter
    # locked target, facing, actor position, state event count or repeat.
    key(input,true);key(opposite_input,true)
    var move:StringName=&"ui_left" if face==&"right" else &"ui_right"
    key(move,true)
    var seen:={}
    var states:={}
    var clip:="field-"+String(tag)
    var frames:Array=data.player.views[face][clip]
    for i in range(180):
        await ticks(1)
        if not main.field_active:break
        if not ok(main.field_action_facing==face and main.field_target==CELL and main.player_facing==face and main.field_action==tag and player.position.distance_to(start)<.0001,"Field target/movement lock "+clip):return {}
        if not ok(String(sprite.animation)==String(face)+"_"+clip,"Wrong clip "+clip):return {}
        if i==1:
            key(input,false);key(opposite_input,false)
        var frame:=sprite.frame
        seen[frame]=true
        if frame>=2:key(move,false)
        var expect:=before_state if frame<3 else after_state
        if not ok(state()==expect and texture_exact(expect),"State/overlay not exact at native "+clip+" frame "+str(frame)):return {}
        states[str(frame)]=String(state())
    key(move,false);key(input,false);key(opposite_input,false)
    await ticks(2)
    if not ok(not main.field_active and state()==after_state and texture_exact(after_state) and player.position.distance_to(start)<.0001 and seen.size()==frames.size(),"Incomplete action "+clip+" frames "+str(seen.keys())):return {}
    var expected_event:="dig_ground" if tag==&"dig" else "pour"
    var actual:=events.slice(n)
    if not ok(actual.size()==1 and actual[0].event==expected_event and actual[0].facing==String(face) and actual[0].clip==clip and actual[0].frame==3 and actual[0].state==String(after_state) and actual[0].overlayExact,"Wrong field event transition "+clip):return {}
    return {"facing":String(face),"tag":clip,"frames":seen.keys(),"stateByFrame":states,"event":actual[0],"movementLocked":true,"actor":xy(start),"target":[CELL.x,CELL.y],"overlayExact":true}
func verify_one(face:StringName)->Dictionary:
    main=load("res://scene-main.tscn").instantiate();root.add_child(main)
    data=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    player=main.player;sprite=main.player_sprite;events.clear()
    if not ok(InputMap.has_action(&"spriteforge_field_dig") and InputMap.has_action(&"spriteforge_field_water"),"Field input mapping missing"):return {}
    if not ok(InputMap.action_get_events(&"spriteforge_field_dig").any(func(v):return v is InputEventKey and v.physical_keycode==KEY_E) and InputMap.action_get_events(&"spriteforge_field_water").any(func(v):return v is InputEventKey and v.physical_keycode==KEY_R),"Expected physical E/R mapped"):return {}
    main.player_frame_event.connect(func(event:String,facing:StringName,clip:StringName,index:int):
        events.append({"event":event,"facing":String(facing),"clip":String(clip),"frame":index,"state":String(state()),"target":[main.field_target.x,main.field_target.y],"overlayExact":texture_exact(state())}))
    await ticks(2)
    if not ok(main.field_cells.size()==1 and state()==&"bare" and texture_exact(&"bare") and main.field_overlays.is_empty(),"Initial native bare soil"):return {}
    # Unsupported left facing at the actual valid field location.
    var spawn:Vector2=main.spawn
    if not await steer(&"ui_left",&"left"):return {}
    player.position=spawn;await ticks(2)
    if not await reject(&"spriteforge_field_dig",&"bare"):return {}
    if not await reject(&"spriteforge_field_water",&"bare"):return {}
    # Walk left on the actual soil path so the native blade/water contact
    # lands inside the authored furrows rather than only the nominated cell.
    key(&"ui_left",true);await ticks(26);key(&"ui_left",false);await ticks(2)
    var motion:StringName=&"ui_down" if face==&"down" else &"ui_right"
    if not await steer(motion,face):return {}
    # Simultaneous action inputs must not choose an arbitrary command.
    key(&"spriteforge_field_dig",true);key(&"spriteforge_field_water",true)
    await ticks(2)
    key(&"spriteforge_field_dig",false);key(&"spriteforge_field_water",false)
    await ticks(2)
    if not ok(not main.field_active and state()==&"bare" and events.is_empty(),"Conflicting E/R started field action"):return {}
    # Field action is accepted only from stationary input; a real arrow +
    # E permits ordinary movement but cannot mutate or begin the field.
    var movement_start:=player.position
    key(motion,true);key(&"spriteforge_field_dig",true)
    await ticks(3)
    key(motion,false);key(&"spriteforge_field_dig",false)
    await ticks(2)
    if not ok(not main.field_active and state()==&"bare" and events.is_empty() and player.position.distance_to(movement_start)>0.01,"Concurrent movement + E did not reject action"):return {}
    var valid:=player.position
    if not ok(valid.x>=106.5 and valid.x<=110.0,"Field contact visible positioning "+str(valid.x)):return {}
    # Right orientation reached by real directional input, not pose mutation.
    if not await reject(&"spriteforge_field_water",&"bare"):return {}
    player.position=Vector2(64,valid.y);await ticks(2)
    if not await reject(&"spriteforge_field_dig",&"bare"):return {}
    # Native actual contact offsets straddle columns 3 and 4 at these roots.
    player.position=Vector2(119 if face==&"down" else 116,144);await ticks(2)
    if not await reject(&"spriteforge_field_dig",&"bare"):return {}
    player.position=valid;await ticks(2)
    var dig:=await action(&"dig",face,&"bare",&"dug")
    if dig.is_empty():return {}
    var overlay_id:int=main.field_overlays[CELL].get_instance_id()
    if not await reject(&"spriteforge_field_dig",&"dug"):return {}
    player.position=Vector2(117,144);await ticks(2)
    if not await reject(&"spriteforge_field_water",&"dug"):return {}
    player.position=valid;await ticks(2)
    var water:=await action(&"water",face,&"dug",&"wet")
    if water.is_empty():return {}
    if not ok(main.field_overlays.size()==1 and main.field_overlays[CELL].get_instance_id()==overlay_id,"Wet state replaced/duplicated overlay"):return {}
    if not await reject(&"spriteforge_field_water",&"wet"):return {}
    if not await reject(&"spriteforge_field_dig",&"wet"):return {}
    if not ok(events.map(func(v):return v.event)==["dig_ground","pour"],"Duplicated/out of order events"):return {}
    var result:Dictionary={"facing":String(face),"dig":dig,"water":water,"events":events.duplicate(true),"finalState":String(state()),"sameOverlayNode":true,"wrongTargetRejected":true,"mixedCellDigWaterRejected":true,"unsupportedFacingRejected":true,"wrongStateAndRepeatRejected":true,"registeredER":true,"simultaneousERRejected":true,"movingERRejected":true}
    main.queue_free()
    await ticks(2)
    return result
func verify()->void:
    var down:=await verify_one(&"down")
    if down.is_empty():return
    var right:=await verify_one(&"right")
    if right.is_empty():return
    var report={"actualGodot":true,"registeredERActionInputs":true,"notOSKeyboard":true,"freshSceneReplayPerFacing":true,"cell":[CELL.x,CELL.y],"replays":[down,right],"actualActionFrames":down.dig.frames.size()+down.water.frames.size()+right.dig.frames.size()+right.water.frames.size(),"eventCount":down.events.size()+right.events.size(),"scope":"Runtime single-cell state, no persistence after scene restart."}
    var file:=FileAccess.open("res://field-runtime-proof.json",FileAccess.WRITE);file.store_string(JSON.stringify(report,"\t"));file.close()
    print("PASS actual Godot field E/R down/right, 30 native action frames, exact event state/texture, rejected invalid targets")
    quit()
