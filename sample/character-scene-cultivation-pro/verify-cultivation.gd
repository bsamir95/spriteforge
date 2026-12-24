extends SceneTree
# Real exported Godot pack. Positive action positions reached with registered
# movement inputs; no teleport, no direct action method or state mutation.
var main: Node
var player: CharacterBody2D
var sprite: AnimatedSprite2D
var data: Dictionary
var events: Array = []
const CELL := Vector2i(3,4)
const KEYS := {"dig":&"spriteforge_field_dig","water":&"spriteforge_field_water","plant":&"spriteforge_field_plant","harvest":&"spriteforge_field_harvest"}
const EXPECT := {"dig":"dig_ground","water":"pour","plant":"plant_seed","harvest":"harvest_grasp"}
func _initialize() -> void: verify.call_deferred()
func ok(value:bool,reason:String) -> bool:
    if not value: push_error(reason); quit(1)
    return value
func ticks(n:int) -> void:
    for i in range(n): await physics_frame; await process_frame
func key(input:StringName,on:bool) -> void:
    if on: Input.action_press(input)
    else: Input.action_release(input)
func tap(input:StringName) -> void:
    key(input,true);await ticks(2);key(input,false);await ticks(2)
func state() -> StringName: return main.field_cells.get(CELL,&"missing")
func art_exact(mark:Sprite2D,file:String) -> bool:
    if mark == null or not mark.visible or mark.centered or mark.position != Vector2(CELL*32) or mark.get_parent() != main.field_layer or main.field_layer.get_index() >= main.world.get_index():return false
    var img := mark.texture.get_image()
    var src := Image.new()
    if src.load_png_from_buffer(FileAccess.get_file_as_bytes("res://"+file)) != OK:return false
    img.convert(Image.FORMAT_RGBA8);src.convert(Image.FORMAT_RGBA8)
    if img.get_size()!=Vector2i(32,32) or img.get_data()!=src.get_data(): print("Art mismatch "+file+" actual size "+str(img.get_size()))
    return img.get_size()==Vector2i(32,32) and img.get_data()==src.get_data()
func overlays() -> bool:
    var s := state()
    var soil:Sprite2D = main.field_overlays.get(CELL)
    var plant:Sprite2D = main.field_plant_overlays.get(CELL)
    if s==&"bare":return soil==null and plant==null
    var soil_file := "field-dug.png" if s in [&"dug",&"planted"] else "field-wet.png"
    if not art_exact(soil,soil_file):return false
    if s in [&"planted",&"watered",&"ripe"]:return art_exact(plant,"field-crop.png" if s==&"ripe" else "field-seed.png")
    return plant==null
# Native composited observation of actual runtime textures (not framebuffer).
# Transparent canvas spans full tile plus actor; same order as scene.
func capture_harvest(stage:String) -> void:
    var image:=Image.create(64,64,false,Image.FORMAT_RGBA8)
    image.fill(Color.TRANSPARENT)
    var mark:Sprite2D=main.field_overlays.get(CELL)
    var crop:Sprite2D=main.field_plant_overlays.get(CELL)
    for overlay:Sprite2D in [mark,crop]:
        if overlay==null or not overlay.visible:continue
        var art:=overlay.texture.get_image();art.convert(Image.FORMAT_RGBA8)
        image.blend_rect(art,Rect2i(Vector2i.ZERO,art.get_size()),Vector2i(16,24))
    var actor_art:=sprite.sprite_frames.get_frame_texture(sprite.animation,sprite.frame).get_image()
    actor_art.convert(Image.FORMAT_RGBA8)
    var actor_pos:=Vector2i(player.position.round())-CELL*32+Vector2i(sprite.offset)+Vector2i(16,24)
    image.blend_rect(actor_art,Rect2i(Vector2i.ZERO,actor_art.get_size()),actor_pos)
    image.save_png("res://harvest-"+stage+"-actual-layers.png")
func reject(tag:String,expected:StringName) -> bool:
    var count := events.size()
    var before := player.position
    await tap(KEYS[tag])
    return ok(not main.field_active and state()==expected and events.size()==count and overlays() and player.position.distance_to(before)<.02,"Rejected "+tag+" state "+String(expected))
func walk_axis(goal:float,axis:int) -> bool:
    var current := player.position[axis]
    var input:StringName = (&"ui_left" if current>goal else &"ui_right") if axis==0 else (&"ui_up" if current>goal else &"ui_down")
    if absf(current-goal) < .25:return true
    key(input,true)
    var reached:=false
    for i in range(1000):
        await ticks(1)
        if absf(player.position[axis]-goal)<.25:
            reached=true
            break
    key(input,false); await ticks(2)
    return ok(reached,"Actual root walk failed: "+str(player.position)+" goal "+str(goal))
func approach(tag:String) -> bool:
    var local:Array = data.player.field.cultivation.actions[tag].root
    var goal := CELL*32+Vector2i(local[0],local[1])
    if not await walk_axis(goal.x,0):return false
    # Walk first to one pixel above goal, then back down to establish facing.
    if not await walk_axis(goal.y-1,1):return false
    if not await walk_axis(goal.y,1):return false
    return ok(Vector2i(player.position.round())==goal and main.player_facing==&"down","Exact approached contact root "+tag+": "+str(player.position))
func action(tag:String,after_state:StringName) -> Dictionary:
    var before_state := state()
    var start := player.position
    var n := events.size()
    var clip := "field-"+tag
    var frames:Array = data.player.views.down[clip]
    var contact_index := -1
    for i in frames.size():
        if frames[i].get("event","")==EXPECT[tag]:contact_index=i
    var seen := {}
    key(KEYS[tag],true)
    await ticks(1);key(KEYS[tag],false)
    if not ok(main.field_active and main.field_target==CELL and state()==before_state and overlays(),"Start "+tag):return {}
    key(&"ui_left",true);key(&"spriteforge_field_water" if tag!="water" else &"spriteforge_field_dig",true)
    for i in range(300):
        if not main.field_active:break
        var frame := sprite.frame
        var expected := before_state if frame<contact_index else after_state
        if not ok(player.position.distance_to(start)<.001 and String(sprite.animation)=="down_"+clip and main.field_target==CELL and state()==expected and overlays(),"Frame "+tag+" "+str(frame)+" state "+String(state())+" expected "+String(expected)+" overlays "+str(overlays())+" move "+str(player.position.distance_to(start))+" anim "+String(sprite.animation)+" target "+str(main.field_target)):return {}
        if tag=="harvest" and not seen.has(frame):
            if frame==0:capture_harvest("pre-grasp")
            elif frame==contact_index:capture_harvest("grasp")
        seen[frame]=String(expected)
        if i==1:key(&"ui_left",false);key(&"spriteforge_field_water" if tag!="water" else &"spriteforge_field_dig",false)
        await ticks(1)
    key(&"ui_left",false);key(&"spriteforge_field_water",false);key(&"spriteforge_field_dig",false)
    await ticks(2)
    var delta:=events.slice(n)
    if not ok(not main.field_active and player.position.distance_to(start)<.001 and state()==after_state and overlays() and seen.size()==frames.size() and delta.size()==1 and delta[0].event==EXPECT[tag] and delta[0].frame==contact_index and delta[0].state==String(after_state) and delta[0].overlayExact,"Finish "+tag+" frames "+str(seen)):return {}
    return {"action":tag,"frames":seen,"event":delta[0],"root":[start.x,start.y],"movementLocked":true}
func open_pack() -> bool:
    main=load("res://scene-main.tscn").instantiate();root.add_child(main)
    player=main.player;sprite=main.player_sprite
    events.clear()
    for entry:Array in [[KEYS.dig,KEY_E],[KEYS.water,KEY_R],[KEYS.plant,KEY_T],[KEYS.harvest,KEY_H],[&"spriteforge_field_mine",KEY_Q]]:
        if not ok(InputMap.has_action(entry[0]) and InputMap.action_get_events(entry[0]).any(func(e):return e is InputEventKey and e.physical_keycode==entry[1]),"Missing action mapping "+str(entry)):return false
    main.player_frame_event.connect(func(event:String,facing:StringName,clip:StringName,index:int):
        events.append({"event":event,"facing":String(facing),"clip":String(clip),"frame":index,"state":String(state()),"overlayExact":overlays()}))
    await ticks(2)
    return ok(player!=null and sprite!=null and main.field_cells.size()==1 and overlays(),"Open cultivation")
func run_one(wet_first:bool) -> Dictionary:
    if not await open_pack():return {}
    var ripe := state()==&"ripe"
    var results:Array=[]
    var tag:="harvest" if ripe else "plant"
    if not await approach(tag):return {}
    var original_soil:int=main.field_overlays[CELL].get_instance_id() if ripe else 0
    if ripe:
        if not await reject("plant",&"ripe") or not await reject("water",&"ripe") or not await reject("dig",&"ripe"):return {}
        key(KEYS.harvest,true);key(&"spriteforge_field_mine",true);await ticks(2);key(KEYS.harvest,false);key(&"spriteforge_field_mine",false);await ticks(2)
        if not ok(state()==&"ripe" and not main.field_active and not main.player_digging and events.is_empty(),"Conflicting Q/H rejected"):return {}
        var h:=await action("harvest",&"harvested")
        if h.is_empty():return {}
        results.append(h)
        capture_harvest("after")
        if not ok(main.field_overlays[CELL].get_instance_id()==original_soil and main.field_plant_overlays.is_empty(),"Wet soil retained / crop removed"):return {}
        if not await reject("harvest",&"harvested"):return {}
    else:
        if not await reject("plant",&"bare") or not await reject("harvest",&"bare") or not await reject("water",&"bare"):return {}
        key(KEYS.plant,true);key(KEYS.dig,true);await ticks(2);key(KEYS.plant,false);key(KEYS.dig,false);await ticks(2)
        if not ok(state()==&"bare" and not main.field_active and events.is_empty(),"Concurrent T/E rejected"):return {}
        key(KEYS.dig,true);key(&"spriteforge_field_mine",true);await ticks(2);key(KEYS.dig,false);key(&"spriteforge_field_mine",false);await ticks(2)
        if not ok(state()==&"bare" and not main.field_active and not main.player_digging and events.is_empty(),"Conflicting Q/E rejected"):return {}
        var d:=await action("dig",&"dug")
        if d.is_empty():return {}
        results.append(d)
        if wet_first:
            var w:=await action("water",&"wet")
            if w.is_empty():return {}
            results.append(w)
        # Reject one native pixel off the authored root; reapproach by movement.
        var local:Array=data.player.field.cultivation.actions.plant.root
        var exact:=CELL*32+Vector2i(local[0],local[1])
        if not await walk_axis(exact.x+1,0):return {}
        if not await walk_axis(exact.y-1,1) or not await walk_axis(exact.y,1):return {}
        if not await reject("plant",&"wet" if wet_first else &"dug"):return {}
        if not await approach("plant"):return {}
        var moving_start:=player.position
        key(KEYS.plant,true);key(&"ui_up",true);await ticks(3);key(KEYS.plant,false);key(&"ui_up",false);await ticks(2)
        if not ok(not main.field_active and state()==(&"wet" if wet_first else &"dug") and player.position.distance_to(moving_start)>.01,"Movement+T rejected"):return {}
        if not await reject("plant",&"wet" if wet_first else &"dug"):return {}
        if not await approach("plant"):return {}
        var p:=await action("plant",&"watered" if wet_first else &"planted")
        if p.is_empty():return {}
        results.append(p)
        var plant_id:int=main.field_plant_overlays[CELL].get_instance_id()
        if not wet_first:
            var w:=await action("water",&"watered")
            if w.is_empty():return {}
            results.append(w)
        if not ok(main.field_plant_overlays[CELL].get_instance_id()==plant_id,"Watering must retain exact seed node"):return {}
        if not await reject("plant",&"watered") or not await reject("harvest",&"watered") or not await reject("dig",&"watered") or not await reject("water",&"watered"):return {}
    var result:={"ripe":ripe,"waterBeforePlant":wet_first,"actions":results,"events":events.duplicate(true),"finalState":String(state()),"exactNativeRootWalked":true}
    main.queue_free();await ticks(2)
    return result
func verify() -> void:
    data=JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var ripe:bool=not data.player.field.cultivation.ripeCells.is_empty()
    var results:Array=[]
    for wet_first:bool in ([false] if ripe else [false,true]):
        var r:=await run_one(wet_first)
        if r.is_empty():return
        results.append(r)
    var report:={"actualGodot":true,"mode":"down-left-right","cultivation":true,"registeredActionInputs":true,"notOSKeyboard":true,"noTeleport":true,"noStateInjection":true,"replays":results}
    var f:=FileAccess.open("res://cultivation-runtime-proof.json",FileAccess.WRITE)
    f.store_string(JSON.stringify(report,"\t"));f.close()
    print("PASS actual Godot cultivation ",results.size()," replay(s)")
    quit()
