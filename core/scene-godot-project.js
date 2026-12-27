// Standalone Godot 4 scene. The resource files are embedded in the ZIP by Scene Editor.
const project = `config_version=5

[application]
config/name="Spriteforge Scene"
run/main_scene="res://scene-main.tscn"

[display]
window/size/viewport_width=640
window/size/viewport_height=480

[rendering]
renderer/rendering_method="gl_compatibility"
environment/defaults/default_clear_color=Color(0.07, 0.10, 0.12, 1)
`

const scene = `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://scene-main.gd" id="1"]

[node name="SpriteforgeScene" type="Node2D"]
script = ExtResource("1")
`

const nativeScene = `[gd_scene load_steps=3 format=3]

[ext_resource type="Script" path="res://scene-main.gd" id="1"]
[ext_resource type="PackedScene" path="res://terrain-editable.tscn" id="2"]

[node name="SpriteforgeScene" type="Node2D"]
script = ExtResource("1")

[node name="Terrain" parent="." instance=ExtResource("2")]
`

const script = `extends Node2D

const TILE := 32
const SPEED := 108.0
const RADIUS := 5.0
var world := Node2D.new()
var player := CharacterBody2D.new()
var bounds := Vector2.ZERO
var spawn := Vector2.ZERO
var blockers: Array[Dictionary] = []
var props: Array[Sprite2D] = []
var test_direction := Vector2.ZERO
var test_mode := false
var collisions := {}

func fail(reason: String) -> void:
    printerr("Spriteforge scene: " + reason)
    get_tree().quit(1)

func number(value: Variant) -> bool:
    return typeof(value) == TYPE_INT or (typeof(value) == TYPE_FLOAT and is_finite(value))

func integer(value: Variant) -> bool:
    return number(value) and floor(value) == value

func point(value: Variant) -> bool:
    return value is Array and value.size() == 2 and number(value[0]) and number(value[1])

func read_json(path: String) -> Variant:
    if not FileAccess.file_exists(path):
        return null
    return JSON.parse_string(FileAccess.get_file_as_string(path))

func load_png(path: String) -> Image:
    if ResourceLoader.exists(path, "Texture2D"):
        var texture := ResourceLoader.load(path, "Texture2D") as Texture2D
        if texture != null:
            return texture.get_image()
    # Fresh source bundles can be checked before the editor has imported PNGs.
    if not FileAccess.file_exists(path):
        return null
    var image := Image.new()
    if image.load_png_from_buffer(FileAccess.get_file_as_bytes(path)) != OK:
        return null
    return image

func solid(center: Vector2, size: Vector2, label: String) -> StaticBody2D:
    var body := StaticBody2D.new()
    body.position = center
    var collider := CollisionShape2D.new()
    var box := RectangleShape2D.new()
    box.size = size
    collider.shape = box
    body.add_child(collider)
    add_child(body)
    blockers.append({"body": body, "rect": Rect2(center - size / 2, size), "label": label})
    return body

func swatch(color: Color, area: Rect2) -> void:
    var mark := ColorRect.new()
    mark.color = color
    mark.position = area.position
    mark.size = area.size
    mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
    player.add_child(mark)

func cell_inside(value: Variant, width: int, height: int) -> bool:
    return point(value) and integer(value[0]) and integer(value[1]) and value[0] >= 0 and value[1] >= 0 and value[0] < width and value[1] < height

func _ready() -> void:
    set_physics_process(false)
    var data: Variant = read_json("res://scene.json")
    if not data is Dictionary or data.get("schemaVersion") != 1 or data.get("tileSize") != TILE:
        return fail("Expected schema 1 and a 32px grid.")
    var width: Variant = data.get("width")
    var height: Variant = data.get("height")
    if not integer(width) or not integer(height) or width < TILE or height < TILE or width > 4096 or height > 4096 or int(width) % TILE != 0 or int(height) % TILE != 0:
        return fail("Invalid world dimensions.")
    bounds = Vector2(width, height)
    var columns := int(width) / TILE
    var rows := int(height) / TILE
    var ground := load_png("res://terrain.png")
    if ground == null or ground.get_size() != Vector2i(bounds):
        return fail("Terrain PNG does not match native world dimensions.")
    var start: Variant = data.get("spawn")
    if not cell_inside(start, columns, rows):
        return fail("Invalid spawn cell.")
    spawn = Vector2(start[0] * TILE + TILE / 2, start[1] * TILE + TILE / 2)
    var blocked: Variant = data.get("blocked", [])
    var objects: Variant = data.get("props", [])
    if not blocked is Array or not objects is Array:
        return fail("Expected blocked and props arrays.")

    texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    var backdrop := Sprite2D.new()
    backdrop.centered = false
    backdrop.texture = ImageTexture.create_from_image(ground)
    add_child(backdrop)
    world.y_sort_enabled = true
    add_child(world)
    for cell: Variant in blocked:
        if not cell_inside(cell, columns, rows):
            return fail("Blocked cell outside the terrain.")
        solid(Vector2(cell[0] * TILE + TILE / 2, cell[1] * TILE + TILE / 2), Vector2(TILE, TILE), "blocked tile")
    for obj: Variant in objects:
        if not obj is Dictionary or not number(obj.get("x")) or not number(obj.get("y")):
            return fail("Invalid prop anchor.")
        var file: Variant = obj.get("image")
        if not file is String or not file.begins_with("prop-") or file.get_file() != file or file.get_extension() != "png":
            return fail("Invalid prop PNG name.")
        var art := load_png("res://" + file)
        if art == null:
            return fail("Missing prop PNG " + file)
        var feet := Vector2(obj.x, obj.y)
        if feet.x < 0 or feet.y < 0 or feet.x > bounds.x or feet.y > bounds.y:
            return fail("Prop anchor outside the terrain.")
        var sprite := Sprite2D.new()
        sprite.centered = false
        sprite.texture = ImageTexture.create_from_image(art)
        sprite.offset = Vector2(-art.get_width() / 2.0, -art.get_height())
        sprite.position = feet
        sprite.name = "Prop_%d" % props.size()
        world.add_child(sprite)
        props.append(sprite)
        var hit: Variant = obj.get("collision")
        if hit != null:
            if not hit is Dictionary or not number(hit.get("width")) or not number(hit.get("height")) or hit.width <= 0 or hit.height <= 0:
                return fail("Invalid prop collision dimensions.")
            solid(feet, Vector2(hit.width, hit.height), "prop " + str(props.size() - 1))

    solid(Vector2(-TILE / 2, bounds.y / 2), Vector2(TILE, bounds.y + 2 * TILE), "west boundary")
    solid(Vector2(bounds.x + TILE / 2, bounds.y / 2), Vector2(TILE, bounds.y + 2 * TILE), "east boundary")
    solid(Vector2(bounds.x / 2, -TILE / 2), Vector2(bounds.x + 2 * TILE, TILE), "north boundary")
    solid(Vector2(bounds.x / 2, bounds.y + TILE / 2), Vector2(bounds.x + 2 * TILE, TILE), "south boundary")
    player.motion_mode = CharacterBody2D.MOTION_MODE_FLOATING
    var collider := CollisionShape2D.new()
    var circle := CircleShape2D.new()
    circle.radius = RADIUS
    collider.shape = circle
    player.add_child(collider)
    player.position = spawn
    world.add_child(player)
    swatch(Color("#202c37"), Rect2(-6, -13, 12, 13))
    swatch(Color("#e9aa4b"), Rect2(-5, -12, 10, 4))
    swatch(Color("#f7d588"), Rect2(-3, -11, 6, 2))
    swatch(Color("#60829e"), Rect2(-4, -8, 8, 5))
    swatch(Color("#233242"), Rect2(-4, -3, 3, 3))
    swatch(Color("#233242"), Rect2(1, -3, 3, 3))
    get_window().size = Vector2i(bounds)
    var args := OS.get_cmdline_user_args()
    if not args.is_empty() and args[0] != "--verify":
        return fail("Unknown Scene Editor runtime arguments.")
    test_mode = not args.is_empty()
    set_physics_process(true)
    if test_mode:
        verify.call_deferred(args)

func _physics_process(_delta: float) -> void:
    var direction := test_direction
    if not test_mode:
        direction = Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down")
        direction += Vector2(int(Input.is_physical_key_pressed(KEY_D)) - int(Input.is_physical_key_pressed(KEY_A)), int(Input.is_physical_key_pressed(KEY_S)) - int(Input.is_physical_key_pressed(KEY_W)))
    player.velocity = direction.limit_length() * SPEED
    player.move_and_slide()
    if test_mode:
        for i in range(player.get_slide_collision_count()):
            collisions[player.get_slide_collision(i).get_collider()] = true

func tick_many(count: int) -> void:
    for i in range(count):
        await get_tree().physics_frame
    await get_tree().process_frame

func step(initial: Vector2, direction: Vector2, count: int) -> Vector2:
    test_direction = Vector2.ZERO
    player.position = initial
    await tick_many(2)
    collisions.clear()
    test_direction = direction
    await tick_many(count)
    test_direction = Vector2.ZERO
    return player.position - initial

func point_clear(target: Vector2, margin: float) -> bool:
    for entry in blockers:
        if entry.rect.grow(margin).has_point(target):
            return false
    return true

func walk_behind_prop() -> bool:
    for sprite in props:
        if sprite.texture.get_height() < 38:
            continue
        var y: float = roundf(sprite.position.y - 23)
        var initial := Vector2(sprite.position.x - 25, y)
        var far := initial + Vector2(50, 0)
        if not point_clear(initial, RADIUS) or not point_clear(far, RADIUS):
            continue
        var art := sprite.texture.get_image()
        var p := Vector2i(Vector2(sprite.texture.get_width() / 2.0, sprite.texture.get_height() - 23))
        if not art.get_used_rect().has_point(p) or art.get_pixelv(p).a < 0.5:
            continue
        var delta: Vector2 = await step(initial, Vector2.RIGHT, 29)
        if delta.x >= 47 and collisions.is_empty():
            print("PASS: CharacterBody2D walked 47+ px through the visible canopy region behind an anchored prop without collision.")
            return true
    return false

func close_color(a: Color, b: Color) -> bool:
    return absf(a.r - b.r) < 0.025 and absf(a.g - b.g) < 0.025 and absf(a.b - b.b) < 0.025

func verify_visual_sort() -> bool:
    # For overlap probes only, place the same actor in front and behind; body
    # movement and collision are exercised independently above.
    set_physics_process(false)
    for sprite in props:
        if sprite.texture.get_height() < 38:
            continue
        var art := sprite.texture.get_image()
        var origin := sprite.position + sprite.offset
        var center_x := int(sprite.texture.get_width()) / 2
        var behind := Vector2i(-1, -1)
        var ahead := Vector2i(-1, -1)
        for x in range(maxi(0, center_x - 9), mini(art.get_width(), center_x + 10)):
            for y in range(0, art.get_height()):
                var color := art.get_pixel(x, y)
                if color.a < 0.99 or close_color(color, Color("#f7d588")):
                    continue
                if y < art.get_height() - 16 and behind.x < 0:
                    behind = Vector2i(x, y)
                if y >= art.get_height() - 8 and ahead.x < 0:
                    ahead = Vector2i(x, y)
        if behind.x < 0 or ahead.x < 0:
            continue
        var samples := [behind, ahead]
        for i in range(samples.size()):
            var sample: Vector2i = samples[i]
            var world_pixel := Vector2i(origin + Vector2(sample))
            player.position = Vector2(world_pixel) + Vector2(0, 10)
            await RenderingServer.frame_post_draw
            var frame := get_viewport().get_texture().get_image()
            if frame == null or not Rect2i(Vector2i.ZERO, frame.get_size()).has_point(world_pixel):
                return false
            var target := art.get_pixelv(sample) if i == 0 else Color("#f7d588")
            if not close_color(frame.get_pixelv(world_pixel), target):
                return false
        print("PASS: actual viewport shows the prop covering the player behind its feet and the player covering the same prop in front.")
        return true
    print("NOTE: no suitably tall opaque prop for direct framebuffer Y-sort samples.")
    return true

func verify(args: PackedStringArray) -> void:
    if args.size() != 1 and args.size() != 2:
        return fail("Usage: --verify [screenshot.png]")
    if not point_clear(spawn, RADIUS):
        return fail("Spawn overlaps solid geometry.")
    var moved := false
    for direction in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]:
        var free: Vector2 = await step(spawn, direction, 10)
        if free.dot(direction) > 11:
            moved = true
            break
    if not moved:
        return fail("Could not walk on open ground from spawn.")
    var tested := 0
    var tested_props := 0
    var tested_tiles := 0
    var tested_bounds := 0
    for entry in blockers:
        var box: Rect2 = entry.rect
        var center := box.get_center()
        for direction in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]:
            var reach: float = box.size.x / 2 if direction.x else box.size.y / 2
            var start: Vector2 = center - direction * (reach + RADIUS + 9.0)
            if not point_clear(start, RADIUS):
                continue
            var delta: Vector2 = await step(start, direction, 11)
            if not collisions.has(entry.body):
                continue
            if delta.dot(direction) >= 15 or delta.dot(direction) <= 1:
                return fail("Player did not stop at " + entry.label)
            tested += 1
            if entry.label.begins_with("prop "):
                tested_props += 1
            elif entry.label == "blocked tile":
                tested_tiles += 1
            else:
                tested_bounds += 1
            break
    if tested_bounds < 1:
        return fail("No accessible world boundary was verified.")
    var has_prop_collision := blockers.any(func(entry): return entry.label.begins_with("prop "))
    var has_blocked_tiles := blockers.any(func(entry): return entry.label == "blocked tile")
    if has_prop_collision and tested_props == 0:
        return fail("No prop collision was reachable from an approach point.")
    if has_blocked_tiles and tested_tiles == 0:
        return fail("No blocked tile was reachable from an approach point.")
    if not world.y_sort_enabled or player.get_parent() != world:
        return fail("Player is not a foot-anchored member of the world Y-sort.")
    for sprite in props:
        if sprite.get_parent() != world or not is_equal_approx(sprite.offset.y + sprite.texture.get_height(), 0):
            return fail("A prop is not bottom-anchored in the world Y-sort.")
    print("PASS: active CharacterBody2D walks from spawn and stops against %d prop anchors, %d blocked terrain tiles, %d world edges (%d total)." % [tested_props, tested_tiles, tested_bounds, tested])
    print("PASS: %d props plus player share Godot Y-sort and bottom/foot anchors." % props.size())
    var walked_behind: bool = await walk_behind_prop()
    if not walked_behind:
        print("NOTE: no traversable opaque canopy probe found in this scene.")
    player.position = spawn
    await tick_many(2)
    if args.size() == 2:
        if DisplayServer.get_name() == "headless":
            return fail("Screenshot requires a non-headless display.")
        if not await verify_visual_sort():
            return fail("Front/back framebuffer Y-sort sample could not be verified.")
        player.position = spawn
        await RenderingServer.frame_post_draw
        var image := get_viewport().get_texture().get_image()
        if image == null or image.is_empty() or image.save_png(args[1]) != OK:
            return fail("Failed to save live scene viewport.")
        print("PASS: captured %dx%d real scene viewport: %s" % [image.get_width(), image.get_height(), args[1]])
    get_tree().quit()
`

const nativeScript = script.replace(`    var ground := load_png("res://terrain.png")
    if ground == null or ground.get_size() != Vector2i(bounds):
        return fail("Terrain PNG does not match native world dimensions.")
`, `    if data.get("terrainMode") != "tilemap":
        return fail("Expected native tilemap terrain mode.")
    var terrain := get_node_or_null("Terrain") as TileMapLayer
    if terrain == null or terrain.tile_set == null or terrain.tile_set.tile_size != Vector2i(TILE, TILE):
        return fail("Expected an editable native Terrain TileMapLayer.")
    if terrain.tile_set.get_terrain_sets_count() == 0 or terrain.tile_set.get_terrains_count(0) == 0:
        return fail("Missing native Terrain Connect brush.")
    print("PASS: scene uses native editable Terrain TileMapLayer (%d cells), with no flattened backdrop." % terrain.get_used_cells().size())
`).replace(`    var backdrop := Sprite2D.new()
    backdrop.centered = false
    backdrop.texture = ImageTexture.create_from_image(ground)
    add_child(backdrop)
`, `    # Terrain is the first static scene child; dynamic props/player sort above it.
`)

const playerFunctions = `
func set_player_animation(spec: Variant) -> bool:
    if not spec is Dictionary or not integer(spec.get("width")) or not integer(spec.get("height")) or spec.width <= 0 or spec.height <= 0:
        return false
    var feet: Variant = spec.get("anchor")
    if not point(feet) or feet[0] < 0 or feet[0] > spec.width or feet[1] < 0 or feet[1] > spec.height:
        return false
    var clips: Variant = spec.get("clips")
    if not clips is Dictionary:
        return false
    var frames := SpriteFrames.new()
    frames.remove_animation(&"default")
    var loaded := {}
    var views: Variant = spec.get("views")
    player_directional = views != null
    if player_directional and (not views is Dictionary or views.size() != 4):
        return false
    var facings := [&"down", &"left", &"right", &"up"] if player_directional else [&""]
    for facing: StringName in facings:
        var view: Variant = views.get(facing) if player_directional else clips
        if not view is Dictionary:
            return false
        for tag in [&"idle", &"walk", &"dig", &"mine"]:
            if tag in [&"dig", &"mine"] and (not player_directional or not view.has(tag)):
                continue
            var animation := player_animation_name(facing, tag)
            var order: Variant = view.get(tag)
            if not order is Array or order.is_empty():
                return false
            frames.add_animation(animation)
            frames.set_animation_speed(animation, 1000.0)
            frames.set_animation_loop(animation, tag in [&"idle", &"walk"])
            var events := {}
            var sounds := {}
            for frame: Variant in order:
                if not frame is Dictionary or not integer(frame.get("duration")) or frame.duration <= 0:
                    return false
                var file: Variant = frame.get("image")
                if not file is String or not file.begins_with("player-") or file.get_file() != file or file.get_extension() != "png":
                    return false
                var texture: Texture2D = loaded.get(file)
                if texture == null:
                    var art := load_png("res://" + file)
                    if art == null or art.get_size() != Vector2i(spec.width, spec.height):
                        return false
                    texture = ImageTexture.create_from_image(art)
                    loaded[file] = texture
                var event: Variant = frame.get("event")
                if event != null and not event is String:
                    return false
                if event is String and not event.is_empty():
                    events[frames.get_frame_count(animation)] = event
                var sound: Variant = frame.get("sound")
                if sound != null:
                    if not sound is String or sound.get_file() != sound or not sound.begins_with("player-") or sound.get_extension() != "wav" or events.get(frames.get_frame_count(animation), "").is_empty():
                        return false
                    var wave := AudioStreamWAV.load_from_file("res://" + sound)
                    if wave == null:
                        return false
                    sounds[frames.get_frame_count(animation)] = wave
                frames.add_frame(animation, texture, float(frame.duration))
            player_events[animation] = events
            player_sounds[animation] = sounds
    player_sprite = AnimatedSprite2D.new()
    player_sprite.name = "LibraryPlayer"
    player_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    player_sprite.sprite_frames = frames
    player_sprite.centered = false
    player_sprite.offset = -Vector2(feet[0], feet[1])
    player.add_child(player_sprite)
    player_audio = AudioStreamPlayer.new()
    player_audio.name = "FrameSfx"
    player.add_child(player_audio)
    player_sprite.frame_changed.connect(report_player_dig_frame)
    player_sprite.animation_finished.connect(finish_player_dig)
    player_sprite.play(player_animation_name(player_facing, &"idle"))
    return true

func player_animation_name(facing: StringName, clip: StringName) -> StringName:
    return StringName(String(facing) + "_" + String(clip)) if player_directional else clip

func player_direction(direction: Vector2) -> StringName:
    if absf(direction.x) > absf(direction.y):
        return &"right" if direction.x > 0 else &"left"
    return &"down" if direction.y > 0 else &"up"

func start_player_dig(action: StringName = &"dig") -> bool:
    if player_digging or player_sprite == null or not player_directional:
        return false
    var animation := player_animation_name(player_facing, action)
    if not player_sprite.sprite_frames.has_animation(animation):
        return false
    player_digging = true
    player_action = action
    player_dig_last_frame = -1
    player_sprite.play(animation)
    report_player_dig_frame()
    return true

func report_player_dig_frame() -> void:
    if not player_digging or player_sprite.animation != player_animation_name(player_facing, player_action):
        return
    var index := player_sprite.frame
    if index <= player_dig_last_frame:
        return
    player_dig_last_frame = index
    var event: String = player_events.get(player_sprite.animation, {}).get(index, "")
    if not event.is_empty():
        var wave: AudioStreamWAV = player_sounds.get(player_sprite.animation, {}).get(index)
        if wave != null:
            player_audio.stream = wave
            player_audio.play()
            player_sound_events += 1
        player_frame_event.emit(event, player_facing, player_action, index)

func finish_player_dig() -> void:
    if not player_digging:
        return
    player_digging = false
    player_sprite.play(player_animation_name(player_facing, &"idle"))

func _unhandled_key_input(event: InputEvent) -> void:
    if not test_mode and event is InputEventKey and event.pressed and not event.echo:
        var key: Key = event.physical_keycode if event.physical_keycode else event.keycode
        if key in [KEY_E, KEY_Q] and start_player_dig(&"mine" if key == KEY_Q else &"dig"):
            get_viewport().set_input_as_handled()

func verify_directional_player() -> bool:
    var directions_to_check := [Vector2.DOWN, Vector2.LEFT, Vector2.RIGHT, Vector2.UP]
    var frames := player_sprite.sprite_frames
    var action_facing: StringName = &""
    for direction: Vector2 in directions_to_check:
        var facing := player_direction(direction)
        var found := false
        for y in range(-4, 5):
            for x in range(-4, 5):
                var origin := spawn + Vector2(x * 12, y * 12)
                if not point_clear(origin, RADIUS) or not point_clear(origin + direction * 7, RADIUS):
                    continue
                player.position = origin
                test_direction = direction
                await tick_many(2)
                found = player_sprite.animation == player_animation_name(facing, &"walk")
                if found:
                    break
            if found:
                break
        test_direction = Vector2.ZERO
        await tick_many(2)
        if not found or player_sprite.animation != player_animation_name(facing, &"idle"):
            return false
        var dig := player_animation_name(facing, &"dig")
        if frames.has_animation(dig) and (action_facing.is_empty() or not player_events[dig].is_empty()):
            action_facing = facing
    print("PASS: all four directional walk states and matching retained idle facings.")
    if action_facing.is_empty():
        return true
    player.position = spawn
    player_facing = action_facing
    var dig := player_animation_name(action_facing, &"dig")
    var recorded := []
    var record := func(event: String, facing: StringName, clip: StringName, index: int):
        recorded.append([event, facing, clip, index])
    player_frame_event.connect(record)
    if not start_player_dig() or start_player_dig():
        return false
    var before := player.position
    test_direction = Vector2.RIGHT
    await tick_many(1)
    test_direction = Vector2.ZERO
    if not before.is_equal_approx(player.position):
        return false
    if player_digging:
        await player_sprite.animation_finished
    if player_digging or player_sprite.animation != player_animation_name(action_facing, &"idle"):
        return false
    var expected := []
    for index in range(frames.get_frame_count(dig)):
        if player_events[dig].has(index):
            expected.append([player_events[dig][index], action_facing, &"dig", index])
    player_frame_event.disconnect(record)
    if recorded != expected:
        return false
    print("PASS: nonlooping directional dig locks movement and emits %d authored events once." % recorded.size())
    for direction: Vector2 in directions_to_check:
        var facing := player_direction(direction)
        var mine := player_animation_name(facing, &"mine")
        if not frames.has_animation(mine) or player_sounds[mine].is_empty():
            continue
        player_facing = facing
        recorded.clear()
        player_frame_event.connect(record)
        var played_before := player_sound_events
        if not start_player_dig(&"mine"):
            return false
        if player_digging:
            await player_sprite.animation_finished
        player_frame_event.disconnect(record)
        if player_sound_events - played_before != player_sounds[mine].size():
            return false
        for entry: Array in recorded:
            if entry[2] != &"mine" or entry[0] != player_events[mine].get(entry[3]):
                return false
        if recorded.size() != player_events[mine].size():
            return false
        print("PASS: authored mining WAV played once at its exported event.")
        break
    return true

func verify_player_animation() -> bool:
    if player_sprite.get_parent() != player or player_sprite.centered:
        return false
    if player_directional:
        return await verify_directional_player()
    if player_sprite.animation != &"idle":
        return false
    var frames := player_sprite.sprite_frames
    if frames.get_frame_count(&"idle") > 1:
        var advanced := {"value": false}
        var visit := func(): advanced.value = true
        player_sprite.frame_changed.connect(visit)
        await get_tree().create_timer(frames.get_frame_duration(&"idle", player_sprite.frame) / 1000.0 + 0.08).timeout
        player_sprite.frame_changed.disconnect(visit)
        if not advanced.value:
            return false
    var moving := {}
    for direction in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]:
        player.position = spawn
        test_direction = Vector2.ZERO
        await tick_many(2)
        test_direction = direction
        for i in range(19):
            await get_tree().physics_frame
            if player_sprite.animation == &"walk":
                moving[player_sprite.frame] = true
        test_direction = Vector2.ZERO
        if not moving.is_empty():
            break
    await tick_many(2)
    if moving.is_empty() or player_sprite.animation != &"idle":
        return false
    for entry in blockers:
        var rect: Rect2 = entry.rect
        for direction in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP]:
            var reach: float = rect.size.x / 2 if direction.x else rect.size.y / 2
            var initial: Vector2 = rect.get_center() - direction * (reach + RADIUS + 8)
            if not point_clear(initial, RADIUS):
                continue
            var moved: Vector2 = await step(initial, direction, 21)
            if collisions.has(entry.body) and moved.dot(direction) < 15:
                if player_sprite.animation != &"idle":
                    return false
                print("PASS: library player idle animates using authored milliseconds, sampled %d walk frame indices while moving, and returns idle while input pushes into a solid." % moving.size())
                return true
    return false
`

function withLibraryPlayer(source) {
  const begin = source.indexOf('    swatch(Color("#202c37")')
  const end = source.indexOf('    get_window().size', begin)
  if (begin < 0 || end < 0) throw new Error('Cannot attach the library player to this scene adapter')
  return (source.slice(0, begin) + `    if not set_player_animation(data.get("player")):
        return fail("Invalid library player frames.")
` + source.slice(end))
    .replace('var collisions := {}',`var collisions := {}
signal player_frame_event(event_name: String, facing: StringName, clip: StringName, frame_index: int)
var player_sprite: AnimatedSprite2D
var player_directional := false
var player_facing: StringName = &"down"
var player_digging := false
var player_dig_last_frame := -1
var player_events := {}
var player_sounds := {}
var player_audio: AudioStreamPlayer
var player_action: StringName = &"dig"
var player_sound_events := 0`)
    .replace('    player.move_and_slide()',`    if player_digging:
        player.velocity = Vector2.ZERO
        return
    var last := player.position
    player.move_and_slide()
    if player_sprite != null:
        if player_directional and not direction.is_zero_approx():
            player_facing = player_direction(direction)
        var clip := &"walk" if player.position.distance_squared_to(last) > 0.0225 else &"idle"
        var next := player_animation_name(player_facing, clip)
        if player_sprite.animation != next:
            player_sprite.play(next)`)
    .replace('    var moved := false',`    if not await verify_player_animation():
        return fail("Library idle/walk playback did not match physics.")
    var moved := false`)
    .replace('        if not await verify_visual_sort():\n            return fail("Front/back framebuffer Y-sort sample could not be verified.")', '')
    + playerFunctions
}

// Keep legacy generated runtime byte-for-byte unchanged when no anchors are authored.
function withPropAnchors(base) {
  return base.replace('        sprite.offset = Vector2(-art.get_width() / 2.0, -art.get_height())',`        var native_anchor: Variant = obj.get("anchor")
        var anchor := Vector2(art.get_width() / 2.0, art.get_height())
        if native_anchor != null:
            if not point(native_anchor) or not integer(native_anchor[0]) or not integer(native_anchor[1]) or native_anchor[0] < 0 or native_anchor[1] < 0 or native_anchor[0] > art.get_width() or native_anchor[1] > art.get_height():
                return fail("Invalid native sprite anchor.")
            anchor = Vector2(native_anchor[0], native_anchor[1])
        sprite.offset = -anchor
        sprite.set_meta("native_anchor", anchor)`)
    .replace('not is_equal_approx(sprite.offset.y + sprite.texture.get_height(), 0)', 'not sprite.offset.is_equal_approx(-Vector2(sprite.get_meta("native_anchor")))')
    .replace('A prop is not bottom-anchored in the world Y-sort.', 'A prop does not use its native anchor in the world Y-sort.')
}
function withPropFootprints(base, extended=false) {
  return base.replace('            solid(feet, Vector2(hit.width, hit.height), "prop " + str(props.size() - 1))',`            solid(feet, Vector2(hit.width, hit.height), "prop " + str(props.size() - 1))
        var local_boxes: Variant = obj.get("collisionFootprints")
        if local_boxes != null:
            if hit != null or not local_boxes is Array or local_boxes.size() < 1 or local_boxes.size() > ${extended?32:4}:
                return fail("Invalid local prop footprints.")
            for i in range(local_boxes.size()):
                var box: Variant = local_boxes[i]
                if not box is Dictionary or ${extended?'not (box.get("dx") is float or box.get("dx") is int) or not (box.get("dy") is float or box.get("dy") is int) or not is_equal_approx(float(box.dx) * 2, round(float(box.dx) * 2)) or not is_equal_approx(float(box.dy) * 2, round(float(box.dy) * 2))':'not integer(box.get("dx")) or not integer(box.get("dy"))'} or abs(box.dx) > 256 or abs(box.dy) > 256 or not integer(box.get("width")) or not integer(box.get("height")) or box.width < 1 or box.width > ${extended?256:64} or box.height < 1 or box.height > ${extended?256:64}:
                    return fail("Invalid local prop footprint.")
                var center := feet + Vector2(box.dx, box.dy)
                var extent := Vector2(box.width, box.height)
                if not Rect2(Vector2.ZERO, bounds).encloses(Rect2(center - extent / 2, extent)):
                    return fail("Local prop footprint outside the terrain.")
                solid(center, extent, "prop " + str(props.size() - 1) + ":" + str(i))`)
}
// Explicit native carry pilot. The ordinary exported scripts do not acquire
// extra inputs, animation tags or behavior unless this option is enabled.
function withNativeCarry(base, projected) {
  return base
    .replace('var player_sound_events := 0', `var player_sound_events := 0
var carry_state: StringName = &"world"
var carry_prop: Sprite2D
var carry_floor_offset := Vector2.ZERO
var carry_object_anchor := Vector2.ZERO
var carry_speed := 0.0
var carry_last_frame := -1
var carry_drop_anchor := Vector2.ZERO`)
    .replace('    get_window().size = Vector2i(bounds)', `    if not set_player_carry(data.get("player"), objects):
        return fail("Invalid native carry pilot.")
    get_window().size = Vector2i(bounds)`)
    .replace(/        for tag in (\[&"idle", &"walk", (?:&"run", )?&"dig", &"mine"\]):/, `        var tags := $1
        if facing == &"down":
            tags.append_array([&"floor-pickup", &"floor-putdown", &"carry-idle", &"carry-walk"])
        for tag: StringName in tags:`)
    .replace(/frames\.set_animation_loop\(animation, tag in (\[&"idle", &"walk"(?:, &"run")?\])\)/, 'frames.set_animation_loop(animation, tag in $1 or tag in [&"carry-idle", &"carry-walk"])')
    .replace('    if player_digging or player_sprite == null or not player_directional:', '    if carry_state != &"world" or player_digging or player_sprite == null or not player_directional:')
    .replace(`    if player_digging:
        player.velocity = Vector2.ZERO
        return
    var last := player.position`,`    if Input.is_action_just_pressed(&"spriteforge_carry"):
        start_player_carry()
    if player_digging or carry_state in [&"picking", &"putting"]:
        player.velocity = Vector2.ZERO
        return
    if carry_state == &"held":
        # This reviewed pilot only contains front-facing carry locomotion.
        # Reject unsupported directional input, rather than silently turning
        # the actor or picking a different unreviewed action animation.
        if not is_zero_approx(direction.x) or direction.y <= 0:
            direction = Vector2.ZERO
        else:
            direction = Vector2(0, minf(direction.y, 1.0))
        player.velocity = direction * carry_speed
${projected?'        player.velocity.y *= walk_projection_y\n':''}    var last := player.position`)
    .replace('        var next := player_animation_name(player_facing, clip)', `        if carry_state == &"held":
            # Ignore subpixel separation jitter from a blocked physics body.
            # A carry walk must make genuine progress along its authored facing.
            clip = &"carry-walk" if direction.y > 0 and player.position.y - last.y > carry_speed * ${projected?'walk_projection_y * ':''}_delta * 0.05 else &"carry-idle"
        var next := player_animation_name(player_facing, clip)`)
    + `
func carry_int_point(value: Variant) -> bool:
    return point(value) and integer(value[0]) and integer(value[1])

func set_player_carry(spec: Variant, objects: Array) -> bool:
    if not spec is Dictionary or spec.get("directionMode") != "eight" or not player_directional or player_sprite == null or not number(spec.get("walkSpeed")) or not number(spec.get("walkProjectionY")):
        return false
    var carry: Variant = spec.get("carry")
    if not carry is Dictionary or carry.get("facing") != "down" or not integer(carry.get("propIndex")) or not number(carry.get("carrySpeed")):
        return false
    var prop_index := int(carry.propIndex)
    if prop_index < 0 or prop_index >= props.size() or prop_index >= objects.size() or carry.carrySpeed < 1 or carry.carrySpeed > spec.walkSpeed or carry.carrySpeed > 512:
        return false
    if not carry_int_point(carry.get("floorOffset")) or not carry_int_point(carry.get("objectAnchor")):
        return false
    var object_spec: Variant = objects[prop_index]
    if not object_spec is Dictionary or object_spec.get("collision") != null or object_spec.get("collisionFootprints") != null:
        return false
    carry_floor_offset = Vector2(carry.floorOffset[0], carry.floorOffset[1])
    if carry_floor_offset.y <= 0:
        return false
    carry_object_anchor = Vector2(carry.objectAnchor[0], carry.objectAnchor[1])
    carry_speed = float(carry.carrySpeed)
    carry_prop = props[prop_index]
    if not carry_int_point(object_spec.get("anchor")) or Vector2(object_spec.anchor[0], object_spec.anchor[1]) != carry_object_anchor:
        return false
    if carry_prop.offset != -carry_object_anchor or carry_prop.get_parent() != world or not carry_prop.position.is_equal_approx(carry_prop.position.round()):
        return false
    if not carry_can_place(carry_prop.position):
        return false
    var view: Variant = spec.get("views", {}).get("down")
    if not view is Dictionary:
        return false
    for tag: StringName in [&"floor-pickup", &"floor-putdown", &"carry-idle", &"carry-walk"]:
        var order: Variant = view.get(tag)
        var animation := player_animation_name(&"down", tag)
        if not order is Array or order.size() < (1 if tag == &"carry-idle" else 2) or order.size() > 32 or not player_sprite.sprite_frames.has_animation(animation):
            return false
        var ownership: String = "world" if tag == &"floor-pickup" else "held"
        var expected: Array = ["crate_grasp", "crate_lifted"] if tag == &"floor-pickup" else (["crate_grounded", "crate_release"] if tag == &"floor-putdown" else [])
        var seen := []
        var grounded := false
        for index in range(order.size()):
            var frame: Variant = order[index]
            if not frame is Dictionary or not carry_int_point(frame.get("objectOffset")):
                return false
            var frame_offset := Vector2(frame.objectOffset[0], frame.objectOffset[1])
            var origin := Vector2(spec.anchor[0], spec.anchor[1]) + frame_offset - carry_object_anchor
            if not Rect2(Vector2.ZERO, Vector2(spec.width, spec.height)).encloses(Rect2(origin, carry_prop.texture.get_size())):
                return false
            var event: Variant = frame.get("event", "")
            if event == null:
                event = ""
            if not event is String:
                return false
            if not event.is_empty():
                if seen.size() >= expected.size() or event != expected[seen.size()]:
                    return false
                if index == 0 or (event in ["crate_lifted", "crate_release"] and index == order.size() - 1):
                    return false
                seen.append(event)
                if event == "crate_grasp":
                    ownership = "held"
                elif event == "crate_grounded":
                    grounded = true
                elif event == "crate_release":
                    ownership = "world"
            if frame.get("ownership") != ownership:
                return false
            if ownership == "world" or event == "crate_grasp" or grounded:
                if frame_offset != carry_floor_offset:
                    return false
            if event == "crate_lifted" and frame_offset.y >= carry_floor_offset.y:
                return false
        if seen != expected:
            return false
    if not InputMap.has_action(&"spriteforge_carry"):
        InputMap.add_action(&"spriteforge_carry")
        var carry_key := InputEventKey.new()
        carry_key.physical_keycode = KEY_F
        InputMap.action_add_event(&"spriteforge_carry", carry_key)
    player_sprite.frame_changed.connect(report_player_carry_frame)
    player_sprite.animation_finished.connect(finish_player_carry)
    return true

func carry_can_place(anchor: Vector2) -> bool:
    if carry_prop == null or not anchor.is_equal_approx(anchor.round()):
        return false
    var target := Rect2(anchor - carry_object_anchor, carry_prop.texture.get_size())
    if not Rect2(Vector2.ZERO, bounds).encloses(target):
        return false
    for entry in blockers:
        if target.intersects(entry.rect):
            return false
    return true

func start_player_carry() -> bool:
    if carry_prop == null or player_digging or player_sprite == null or player_facing != &"down":
        return false
    var target := player.position.round() + carry_floor_offset
    var tag: StringName
    if carry_state == &"world":
        if not carry_prop.visible or carry_prop.position != target or not carry_can_place(target):
            return false
        tag = &"floor-pickup"
        carry_state = &"picking"
    elif carry_state == &"held":
        if carry_prop.visible or not carry_can_place(target):
            return false
        carry_drop_anchor = target
        tag = &"floor-putdown"
        carry_state = &"putting"
    else:
        return false
    carry_last_frame = -1
    player.velocity = Vector2.ZERO
    player_sprite.play(player_animation_name(&"down", tag))
    report_player_carry_frame()
    return true

func report_player_carry_frame() -> void:
    if not carry_state in [&"picking", &"putting"] or player_sprite == null:
        return
    var clip: StringName = &"floor-pickup" if carry_state == &"picking" else &"floor-putdown"
    if player_sprite.animation != player_animation_name(&"down", clip):
        return
    var current := player_sprite.frame
    if current <= carry_last_frame:
        return
    for index in range(carry_last_frame + 1, current + 1):
        var event: String = player_events.get(player_sprite.animation, {}).get(index, "")
        if event == "crate_grasp":
            carry_prop.hide()
        elif event == "crate_release":
            carry_prop.position = carry_drop_anchor
            carry_prop.show()
        if not event.is_empty():
            player_frame_event.emit(event, &"down", clip, index)
    carry_last_frame = current

func finish_player_carry() -> void:
    if not carry_state in [&"picking", &"putting"]:
        return
    report_player_carry_frame()
    if carry_state == &"picking":
        if carry_prop.visible:
            return fail("Native carry clip did not grasp its world object.")
        carry_state = &"held"
        player_sprite.play(player_animation_name(&"down", &"carry-idle"))
    else:
        if not carry_prop.visible:
            return fail("Native putdown clip did not release its world object.")
        carry_state = &"world"
        player_sprite.play(player_animation_name(&"down", &"idle"))
`
}

// Explicit three-direction extension. Start with the reviewed front-only
// adapter, then replace only its carry behavior for mode "three". Neither
// the existing front-only generator nor the ordinary runtime changes bytes.
function withDirectionalCarry(base, projected) {
  const front=withNativeCarry(base, projected)
  const directional=front
    .replace('var carry_drop_anchor := Vector2.ZERO', `var carry_drop_anchor := Vector2.ZERO
const CARRY_FACINGS := [&"down", &"left", &"right"]
var carry_world_facing: StringName = &"down"
var carry_action_facing: StringName = &"down"
var carry_profiles := {}`)
    .replace('        if facing == &"down":\n            tags.append_array', '        if facing in CARRY_FACINGS:\n            tags.append_array')
    .replace(`        # This reviewed pilot only contains front-facing carry locomotion.
        # Reject unsupported directional input, rather than silently turning
        # the actor or picking a different unreviewed action animation.
        if not is_zero_approx(direction.x) or direction.y <= 0:
            direction = Vector2.ZERO
        else:
            direction = Vector2(0, minf(direction.y, 1.0))
        player.velocity = direction * carry_speed
`, `        # The held actor can move down or to either side. Never infer a
        # missing rear/diagonal animation or reinterpret unsupported input.
        if direction.y < 0 or (not is_zero_approx(direction.x) and not is_zero_approx(direction.y)):
            direction = Vector2.ZERO
        elif is_zero_approx(direction.x):
            direction = Vector2(0, minf(direction.y, 1.0))
        else:
            direction = Vector2(clampf(direction.x, -1.0, 1.0), 0)
        player.velocity = direction * carry_speed
`)
    .replace(`        if carry_state == &"held":
            # Ignore subpixel separation jitter from a blocked physics body.
            # A carry walk must make genuine progress along its authored facing.
            clip = &"carry-walk" if direction.y > 0 and player.position.y - last.y > carry_speed * ${projected?'walk_projection_y * ':''}_delta * 0.05 else &"carry-idle"
`, `        if carry_state == &"held":
            carry_select_profile(player_facing)
            # Measure actual progress in the accepted direction, not merely
            # pressed input or small collision-separation jitter.
            var expected := direction.length() * carry_speed
${projected?'            if direction.y > 0:\n                expected *= walk_projection_y\n':''}            var progress := (player.position - last).dot(direction.normalized())
            clip = &"carry-walk" if not direction.is_zero_approx() and progress > expected * _delta * 0.05 else &"carry-idle"
`)
  const start=directional.indexOf('func set_player_carry(spec: Variant, objects: Array) -> bool:')
  if(start<0 || !directional.includes('if facing in CARRY_FACINGS:') || !directional.includes('var progress := (player.position - last).dot(direction.normalized())')) throw new Error('Cannot attach the three-direction native carry runtime')
  return directional.slice(0,start)+`func set_player_carry(spec: Variant, objects: Array) -> bool:
    if not spec is Dictionary or spec.get("directionMode") != "eight" or not player_directional or player_sprite == null or not number(spec.get("walkSpeed")) or not number(spec.get("walkProjectionY")):
        return false
    var carry: Variant = spec.get("carry")
    if not carry is Dictionary or carry.get("mode") != "three" or carry.get("facing") != "down" or not integer(carry.get("propIndex")) or not number(carry.get("carrySpeed")):
        return false
    var prop_index := int(carry.propIndex)
    if prop_index < 0 or prop_index >= props.size() or prop_index >= objects.size() or carry.carrySpeed < 1 or carry.carrySpeed > spec.walkSpeed or carry.carrySpeed > 512:
        return false
    if not carry_int_point(carry.get("floorOffset")) or not carry_int_point(carry.get("objectAnchor")):
        return false
    var object_spec: Variant = objects[prop_index]
    if not object_spec is Dictionary or object_spec.get("collision") != null or object_spec.get("collisionFootprints") != null or not carry_int_point(object_spec.get("anchor")):
        return false
    carry_prop = props[prop_index]
    carry_speed = float(carry.carrySpeed)
    var variants: Variant = carry.get("variants")
    if not variants is Dictionary or variants.size() != CARRY_FACINGS.size():
        return false
    for facing: StringName in spec.views:
        if facing in CARRY_FACINGS:
            continue
        for tag: StringName in [&"floor-pickup", &"floor-putdown", &"carry-idle", &"carry-walk"]:
            if spec.views[facing].has(tag):
                return false
    for facing: StringName in CARRY_FACINGS:
        var profile: Variant = variants.get(facing)
        if not profile is Dictionary or not carry_int_point(profile.get("floorOffset")) or not carry_int_point(profile.get("objectAnchor")) or not integer(profile.get("width")) or not integer(profile.get("height")):
            return false
        var crop_size := Vector2(profile.width, profile.height)
        var floor_offset := Vector2(profile.floorOffset[0], profile.floorOffset[1])
        var object_anchor := Vector2(profile.objectAnchor[0], profile.objectAnchor[1])
        if crop_size.x < 1 or crop_size.y < 1 or crop_size.x > spec.width or crop_size.y > spec.height or object_anchor != Vector2(floor(crop_size.x / 2.0), crop_size.y):
            return false
        if floor_offset.y <= 0 or (facing == &"down" and floor_offset.x != 0) or (facing == &"left" and floor_offset.x >= 0) or (facing == &"right" and floor_offset.x <= 0):
            return false
        var file: Variant = profile.get("image")
        var expected_file := String(object_spec.get("image", "")) if facing == &"down" else "carry-ground-" + String(facing) + ".png"
        if not file is String or file != expected_file or file.get_file() != file or file.get_extension() != "png":
            return false
        var texture: Texture2D
        if facing == &"down":
            texture = carry_prop.texture
            if floor_offset != Vector2(carry.floorOffset[0], carry.floorOffset[1]) or object_anchor != Vector2(carry.objectAnchor[0], carry.objectAnchor[1]) or object_anchor != Vector2(object_spec.anchor[0], object_spec.anchor[1]):
                return false
        else:
            var art := load_png("res://" + file)
            if art == null:
                return false
            texture = ImageTexture.create_from_image(art)
        if texture == null or texture.get_size() != crop_size:
            return false
        carry_profiles[facing] = {"texture": texture, "floor_offset": floor_offset, "object_anchor": object_anchor}
        if not validate_carry_view(spec, facing, crop_size, floor_offset, object_anchor):
            return false
    carry_select_profile(carry_world_facing)
    if carry_prop.offset != -carry_object_anchor or carry_prop.get_parent() != world or not carry_prop.position.is_equal_approx(carry_prop.position.round()) or not carry_can_place(carry_prop.position, carry_world_facing):
        return false
    if not InputMap.has_action(&"spriteforge_carry"):
        InputMap.add_action(&"spriteforge_carry")
        var carry_key := InputEventKey.new()
        carry_key.physical_keycode = KEY_F
        InputMap.action_add_event(&"spriteforge_carry", carry_key)
    player_sprite.frame_changed.connect(report_player_carry_frame)
    player_sprite.animation_finished.connect(finish_player_carry)
    return true

func validate_carry_view(spec: Dictionary, facing: StringName, crop_size: Vector2, floor_offset: Vector2, object_anchor: Vector2) -> bool:
    var view: Variant = spec.get("views", {}).get(facing)
    if not view is Dictionary:
        return false
    for tag: StringName in [&"floor-pickup", &"floor-putdown", &"carry-idle", &"carry-walk"]:
        var order: Variant = view.get(tag)
        var animation := player_animation_name(facing, tag)
        if not order is Array or order.size() < (1 if tag == &"carry-idle" else 2) or order.size() > 32 or not player_sprite.sprite_frames.has_animation(animation):
            return false
        var ownership: String = "world" if tag == &"floor-pickup" else "held"
        var expected: Array = ["crate_grasp", "crate_lifted"] if tag == &"floor-pickup" else (["crate_grounded", "crate_release"] if tag == &"floor-putdown" else [])
        var seen := []
        var grounded := false
        for index in range(order.size()):
            var frame: Variant = order[index]
            if not frame is Dictionary or not carry_int_point(frame.get("objectOffset")):
                return false
            var frame_offset := Vector2(frame.objectOffset[0], frame.objectOffset[1])
            var origin := Vector2(spec.anchor[0], spec.anchor[1]) + frame_offset - object_anchor
            if not Rect2(Vector2.ZERO, Vector2(spec.width, spec.height)).encloses(Rect2(origin, crop_size)):
                return false
            var event: Variant = frame.get("event", "")
            if event == null:
                event = ""
            if not event is String:
                return false
            if not event.is_empty():
                if seen.size() >= expected.size() or event != expected[seen.size()]:
                    return false
                if index == 0 or (event in ["crate_lifted", "crate_release"] and index == order.size() - 1):
                    return false
                seen.append(event)
                if event == "crate_grasp":
                    ownership = "held"
                elif event == "crate_grounded":
                    grounded = true
                elif event == "crate_release":
                    ownership = "world"
            if frame.get("ownership") != ownership:
                return false
            if ownership == "world" or event == "crate_grasp" or grounded:
                if frame_offset != floor_offset:
                    return false
            if event == "crate_lifted" and frame_offset.y >= floor_offset.y:
                return false
        if seen != expected:
            return false
    return true

func carry_select_profile(facing: StringName) -> void:
    var profile: Dictionary = carry_profiles[facing]
    carry_floor_offset = profile.floor_offset
    carry_object_anchor = profile.object_anchor

func carry_can_place(anchor: Vector2, facing: StringName = &"") -> bool:
    if facing.is_empty():
        facing = carry_world_facing if carry_state == &"world" else player_facing
    if carry_prop == null or not carry_profiles.has(facing) or not anchor.is_equal_approx(anchor.round()):
        return false
    var profile: Dictionary = carry_profiles[facing]
    var texture: Texture2D = profile.texture
    var target := Rect2(anchor - Vector2(profile.object_anchor), texture.get_size())
    if not Rect2(Vector2.ZERO, bounds).encloses(target):
        return false
    for entry in blockers:
        if target.intersects(entry.rect):
            return false
    return true

func start_player_carry() -> bool:
    if carry_prop == null or player_digging or player_sprite == null or not carry_profiles.has(player_facing):
        return false
    var profile: Dictionary = carry_profiles[player_facing]
    var target := player.position.round() + Vector2(profile.floor_offset)
    var tag: StringName
    if carry_state == &"world":
        if player_facing != carry_world_facing or not carry_prop.visible or carry_prop.position != target or not carry_can_place(target, player_facing):
            return false
        tag = &"floor-pickup"
        carry_state = &"picking"
    elif carry_state == &"held":
        if carry_prop.visible or not carry_can_place(target, player_facing):
            return false
        carry_drop_anchor = target
        tag = &"floor-putdown"
        carry_state = &"putting"
    else:
        return false
    carry_action_facing = player_facing
    carry_select_profile(carry_action_facing)
    carry_last_frame = -1
    player.velocity = Vector2.ZERO
    player_sprite.play(player_animation_name(carry_action_facing, tag))
    report_player_carry_frame()
    return true

func report_player_carry_frame() -> void:
    if not carry_state in [&"picking", &"putting"] or player_sprite == null:
        return
    var clip: StringName = &"floor-pickup" if carry_state == &"picking" else &"floor-putdown"
    if player_sprite.animation != player_animation_name(carry_action_facing, clip):
        return
    var current := player_sprite.frame
    if current <= carry_last_frame:
        return
    for index in range(carry_last_frame + 1, current + 1):
        var event: String = player_events.get(player_sprite.animation, {}).get(index, "")
        if event == "crate_grasp":
            carry_prop.hide()
        elif event == "crate_release":
            # The original world prop node remains authoritative. Swap its
            # native ground projection only at the authored release instant.
            var profile: Dictionary = carry_profiles[carry_action_facing]
            carry_prop.texture = profile.texture
            carry_prop.offset = -Vector2(profile.object_anchor)
            carry_prop.set_meta("native_anchor", Vector2(profile.object_anchor))
            carry_prop.position = carry_drop_anchor
            carry_world_facing = carry_action_facing
            carry_prop.show()
        if not event.is_empty():
            player_frame_event.emit(event, carry_action_facing, clip, index)
    carry_last_frame = current

func finish_player_carry() -> void:
    if not carry_state in [&"picking", &"putting"]:
        return
    report_player_carry_frame()
    player_facing = carry_action_facing
    if carry_state == &"picking":
        if carry_prop.visible:
            return fail("Native carry clip did not grasp its world object.")
        carry_state = &"held"
        player_sprite.play(player_animation_name(carry_action_facing, &"carry-idle"))
    else:
        if not carry_prop.visible:
            return fail("Native putdown clip did not release its world object.")
        carry_state = &"world"
        player_sprite.play(player_animation_name(carry_action_facing, &"idle"))
`
}

// The reviewed field pilot is independently opted in. E/R drive authored
// one-shots, and only their native contact event changes an eligible cell.
// Existing carry and ordinary scene generators never get these replacements.
function withNativeField(base) {
  const fieldRuntime=base
    .replace('var player_sound_events := 0', `var player_sound_events := 0
const FIELD_FACINGS := [&"down", &"right"]
var field_active := false
var field_action: StringName = &""
var field_action_facing: StringName = &"down"
var field_target := Vector2i(-1, -1)
var field_anchor := Vector2i.ZERO
var field_last_frame := -1
var field_applied := false
var field_cells := {}
var field_overlays := {}
var field_profiles := {}
var field_layer: Node2D
var field_dug_texture: Texture2D
var field_wet_texture: Texture2D`)
    .replace('    get_window().size = Vector2i(bounds)', `    if not set_player_field(data.get("player")):
        return fail("Invalid native field pilot.")
    get_window().size = Vector2i(bounds)`)
    .replace(/        for tag in (\[&"idle", &"walk", (?:&"run", )?&"dig", &"mine"\]):/, `        var tags := $1
        if facing in FIELD_FACINGS:
            tags.append_array([&"field-dig", &"field-water"])
        for tag: StringName in tags:`)
    .replace('    if player_digging or player_sprite == null or not player_directional:', '    if field_active or player_digging or player_sprite == null or not player_directional:')
    .replace('        if key in [KEY_E, KEY_Q] and start_player_dig(&"mine" if key == KEY_Q else &"dig"):', '        if key == KEY_Q and start_player_dig(&"mine"):')
    .replace(`    if player_digging:
        player.velocity = Vector2.ZERO
        return
    var last := player.position`, `    var field_dig_input := Input.is_action_just_pressed(&"spriteforge_field_dig")
    var field_water_input := Input.is_action_just_pressed(&"spriteforge_field_water")
    # Concurrent movement and action is ambiguous; ordinary movement
    # still proceeds, but no field target is inferred in that tick.
    if field_dig_input != field_water_input and direction.is_zero_approx() and not field_active and not player_digging:
        start_player_field(&"dig" if field_dig_input else &"water")
    if player_digging or field_active:
        player.velocity = Vector2.ZERO
        return
    var last := player.position`)
  if(!fieldRuntime.includes('if facing in FIELD_FACINGS:') || !fieldRuntime.includes('if player_digging or field_active:') || !fieldRuntime.includes('if key == KEY_Q and start_player_dig')) throw new Error('Cannot attach reviewed native field runtime')
  return fieldRuntime+`
func field_int_point(value: Variant) -> bool:
    return point(value) and integer(value[0]) and integer(value[1])

func field_sprite_overlaps(sprite: Sprite2D, cell: Vector2i) -> bool:
    var art := sprite.texture.get_image()
    if art == null:
        return true
    var top_left := sprite.position + sprite.offset
    var origin := Vector2i(floori(top_left.x), floori(top_left.y))
    var overlap := Rect2i(origin, art.get_size()).intersection(Rect2i(cell * TILE, Vector2i(TILE,TILE)))
    for y in range(overlap.position.y, overlap.end.y):
        for x in range(overlap.position.x, overlap.end.x):
            if art.get_pixel(x - origin.x, y - origin.y).a > 0:
                return true
    return false

func field_tile_metadata(tiles: Array, tile_id: Variant) -> Dictionary:
    if not integer(tile_id):
        return {}
    var result := {}
    for tile: Variant in tiles:
        if tile is Dictionary and tile.get("id") == tile_id:
            if not result.is_empty():
                return {}
            result = tile
    return result

func field_soil_tile(map: Dictionary, tileset: Dictionary, cell: Vector2i, full_mask: int) -> Dictionary:
    if cell.x <= 0 or cell.y <= 0 or cell.x >= map.width - 1 or cell.y >= map.height - 1:
        return {}
    for y in range(cell.y - 1, cell.y + 2):
        for x in range(cell.x - 1, cell.x + 2):
            if map.grid[y][x] != "1":
                return {}
    var tile := field_tile_metadata(tileset.tiles, map.cells[cell.y * int(map.width) + cell.x])
    if tile.is_empty() or tile.get("material") != "soil" or tile.get("mask") != full_mask or not integer(tile.get("col")) or not integer(tile.get("row")):
        return {}
    var terrain := get_node_or_null("Terrain") as TileMapLayer
    if terrain == null or terrain.get_cell_atlas_coords(cell) != Vector2i(tile.col, tile.row):
        return {}
    return tile

func field_art_matches(terrain: Image, dug: Image, wet: Image, cell: Vector2i) -> bool:
    var changed_dug := false
    var changed_wet := false
    var changed_states := false
    for y in range(TILE):
        for x in range(TILE):
            var base_color := terrain.get_pixelv(cell * TILE + Vector2i(x,y))
            var d := dug.get_pixel(x,y)
            var w := wet.get_pixel(x,y)
            if base_color.a != 1.0 or d.a not in [0.0,1.0] or w.a not in [0.0,1.0]:
                return false
            var composed_dug := base_color if d.a == 0.0 else d
            var composed_wet := base_color if w.a == 0.0 else w
            if x < 4 or y < 4 or x >= TILE - 4 or y >= TILE - 4:
                if composed_dug != base_color or composed_wet != base_color:
                    return false
            changed_dug = changed_dug or composed_dug != base_color
            changed_wet = changed_wet or composed_wet != base_color
            changed_states = changed_states or composed_dug != composed_wet
    return changed_dug and changed_wet and changed_states

func set_player_field(spec: Variant) -> bool:
    if not spec is Dictionary or spec.get("directionMode") != "eight" or not player_directional or player_sprite == null or spec.get("carry") != null or not number(spec.get("walkSpeed")) or not number(spec.get("walkProjectionY")) or spec.get("width") != TILE or spec.get("height") != TILE:
        return false
    var field: Variant = spec.get("field")
    if not field is Dictionary or field.get("mode") != "down-right" or field.get("dugImage") != "field-dug.png" or field.get("wetImage") != "field-wet.png":
        return false
    if not field_int_point(spec.get("anchor")):
        return false
    var cells: Variant = field.get("cells")
    if not cells is Array or cells.is_empty() or cells.size() > 64:
        return false
    var map: Variant = read_json("res://map.json")
    var tileset: Variant = read_json("res://tileset.json")
    if not map is Dictionary or not tileset is Dictionary or map.get("schemaVersion") != 1 or tileset.get("schemaVersion") != 1 or map.get("tileSize") != TILE or tileset.get("tileSize") != TILE:
        return false
    if map.get("width") != int(bounds.x) / TILE or map.get("height") != int(bounds.y) / TILE or not map.get("grid") is Array or map.grid.size() != map.height or not map.get("cells") is Array or map.cells.size() != map.width * map.height:
        return false
    for row: Variant in map.grid:
        if not row is String or row.length() != map.width:
            return false
        for x in range(row.length()):
            if row[x] not in ["0","1"]:
                return false
    var recipe: Variant = tileset.get("recipe")
    if not recipe is Dictionary or recipe.get("foreground") != "soil" or recipe.get("background") != "grass" or not tileset.get("tiles") is Array or not tileset.get("lookup") is Array or tileset.lookup.size() < 256:
        return false
    var full := field_tile_metadata(tileset.tiles, tileset.lookup[255])
    if full.is_empty() or full.get("material") != "soil" or not integer(full.get("mask")):
        return false
    var full_mask := int(full.mask)
    if (tileset.get("system") == "blob47" and full_mask != 255) or (tileset.get("system") == "edge16" and full_mask != 15) or tileset.get("system") not in ["blob47","edge16"]:
        return false
    for raw: Variant in cells:
        if not cell_inside(raw, int(bounds.x) / TILE, int(bounds.y) / TILE):
            return false
        var cell := Vector2i(raw[0], raw[1])
        if field_cells.has(cell) or field_soil_tile(map,tileset,cell,full_mask).is_empty():
            return false
        var tile_box := Rect2(Vector2(cell * TILE), Vector2(TILE, TILE))
        for entry in blockers:
            if tile_box.intersects(entry.rect):
                return false
        for sprite: Sprite2D in props:
            var origin := sprite.position + sprite.offset
            var prop_box := Rect2(Vector2(floorf(origin.x),floorf(origin.y)),sprite.texture.get_size())
            if tile_box.intersects(prop_box):
                return false
        var path := get_node_or_null("ContinuousPathOverlay") as Sprite2D
        if path != null and field_sprite_overlaps(path,cell):
            return false
        field_cells[cell] = &"bare"
    var dug := load_png("res://field-dug.png")
    var wet := load_png("res://field-wet.png")
    if dug == null or wet == null or dug.get_size() != Vector2i(TILE,TILE) or wet.get_size() != Vector2i(TILE,TILE) or dug.get_used_rect().size == Vector2i.ZERO or wet.get_used_rect().size == Vector2i.ZERO:
        return false
    var terrain := load_png("res://terrain.png")
    if terrain == null or terrain.get_size() != Vector2i(bounds):
        return false
    for cell: Vector2i in field_cells:
        if not field_art_matches(terrain,dug,wet,cell):
            return false
    field_dug_texture = ImageTexture.create_from_image(dug)
    field_wet_texture = ImageTexture.create_from_image(wet)
    var views: Variant = field.get("views")
    if not views is Dictionary or views.size() != FIELD_FACINGS.size():
        return false
    for facing: StringName in spec.views:
        if facing in FIELD_FACINGS:
            continue
        if spec.views[facing].has("field-dig") or spec.views[facing].has("field-water"):
            return false
    var actor_anchor := Vector2i(spec.anchor[0],spec.anchor[1])
    var actor_rect := Rect2i(Vector2i.ZERO,Vector2i(spec.width,spec.height))
    for facing: StringName in FIELD_FACINGS:
        var profile: Variant = views.get(facing)
        if not profile is Dictionary or profile.size() != 2:
            return false
        field_profiles[facing] = {}
        for action: StringName in [&"dig", &"water"]:
            var offsets: Variant = profile.get(action)
            if not offsets is Array or offsets.is_empty() or offsets.size() > 128:
                return false
            var contacts: Array[Vector2i] = []
            for raw: Variant in offsets:
                if not field_int_point(raw):
                    return false
                var offset := Vector2i(raw[0],raw[1])
                if not actor_rect.has_point(actor_anchor + offset) or contacts.has(offset) or offset.y < 0 or (facing == &"down" and offset.y <= 0) or (facing == &"right" and offset.x <= 0):
                    return false
                contacts.append(offset)
            var tag := StringName("field-" + String(action))
            var animation := player_animation_name(facing, tag)
            var order: Variant = spec.views[facing].get(tag)
            if not order is Array or order.size() < 3 or order.size() > 32 or not player_sprite.sprite_frames.has_animation(animation):
                return false
            var expected := "dig_ground" if action == &"dig" else "pour"
            var seen := false
            for index in range(order.size()):
                var frame: Variant = order[index]
                if not frame is Dictionary or frame.get("sound") != null or not integer(frame.get("duration")) or frame.duration < 10 or frame.duration > 60000:
                    return false
                var event: Variant = frame.get("event", "")
                if event == null:
                    event = ""
                if not event is String:
                    return false
                if not event.is_empty():
                    if seen or event != expected or index == 0 or index == order.size() - 1:
                        return false
                    seen = true
            if not seen:
                return false
            field_profiles[facing][action] = contacts

    # Independent mutable overlay plane. Existing terrain/continuous paths
    # and y-sorted world props/player are not reparented or edited.
    field_layer = Node2D.new()
    field_layer.name = "NativeFieldOverlay"
    add_child(field_layer)
    move_child(field_layer, world.get_index())
    if not InputMap.has_action(&"spriteforge_field_dig"):
        InputMap.add_action(&"spriteforge_field_dig")
        var dig_key := InputEventKey.new()
        dig_key.physical_keycode = KEY_E
        InputMap.action_add_event(&"spriteforge_field_dig", dig_key)
    if not InputMap.has_action(&"spriteforge_field_water"):
        InputMap.add_action(&"spriteforge_field_water")
        var water_key := InputEventKey.new()
        water_key.physical_keycode = KEY_R
        InputMap.action_add_event(&"spriteforge_field_water", water_key)
    player_sprite.frame_changed.connect(report_player_field_frame)
    player_sprite.animation_finished.connect(finish_player_field)
    return true

func field_cell_for(facing: StringName, action: StringName) -> Vector2i:
    if not field_profiles.has(facing) or not field_profiles[facing].has(action):
        return Vector2i(-1,-1)
    var anchor := Vector2i(player.position.round())
    var target := Vector2i(-1,-1)
    var first := true
    for offset: Vector2i in field_profiles[facing][action]:
        var contact := anchor + offset
        var tile := Vector2i(floori(float(contact.x) / TILE), floori(float(contact.y) / TILE))
        if first:
            target = tile
            first = false
        elif tile != target:
            return Vector2i(-1,-1)
    return target

func start_player_field(action: StringName) -> bool:
    if field_active or player_digging or player_sprite == null or not field_profiles.has(player_facing) or action not in [&"dig", &"water"]:
        return false
    var target := field_cell_for(player_facing, action)
    var expected: StringName = &"bare" if action == &"dig" else &"dug"
    if field_cells.get(target, &"") != expected:
        return false
    field_action = action
    field_action_facing = player_facing
    field_target = target
    field_anchor = Vector2i(player.position.round())
    field_last_frame = -1
    field_applied = false
    field_active = true
    player.velocity = Vector2.ZERO
    player_sprite.play(player_animation_name(field_action_facing, StringName("field-" + String(action))))
    report_player_field_frame()
    return true

func report_player_field_frame() -> void:
    if not field_active or player_sprite == null:
        return
    var clip := StringName("field-" + String(field_action))
    if player_sprite.animation != player_animation_name(field_action_facing, clip):
        return
    var current := player_sprite.frame
    if current <= field_last_frame:
        return
    for index in range(field_last_frame + 1, current + 1):
        var event: String = player_events.get(player_sprite.animation, {}).get(index, "")
        if event.is_empty():
            continue
        var expected: String = "dig_ground" if field_action == &"dig" else "pour"
        if field_applied or event != expected:
            return fail("Unexpected native field event.")
        var previous: StringName = &"bare" if field_action == &"dig" else &"dug"
        if Vector2i(player.position.round()) != field_anchor or field_cell_for(field_action_facing, field_action) != field_target or field_cells.get(field_target, &"") != previous:
            return fail("Native field target changed before authored contact.")
        var mark: Sprite2D = field_overlays.get(field_target)
        if mark == null:
            mark = Sprite2D.new()
            mark.name = "Field_%d_%d" % [field_target.x, field_target.y]
            mark.centered = false
            mark.position = Vector2(field_target * TILE)
            field_layer.add_child(mark)
            field_overlays[field_target] = mark
        mark.texture = field_dug_texture if field_action == &"dig" else field_wet_texture
        field_cells[field_target] = &"dug" if field_action == &"dig" else &"wet"
        field_applied = true
        player_frame_event.emit(event, field_action_facing, clip, index)
    field_last_frame = current

func finish_player_field() -> void:
    if not field_active:
        return
    report_player_field_frame()
    if not field_applied:
        return fail("Native field clip ended without authored contact.")
    player_facing = field_action_facing
    field_active = false
    player_sprite.play(player_animation_name(field_action_facing, &"idle"))
`
}

// The third authored facing is an opt-in extension of the already verified
// field runtime. Keep the old two-facing generated source exactly intact.
function withDirectionalField(base) {
  const patches=[
    ['const FIELD_FACINGS := [&"down", &"right"]','const FIELD_FACINGS := [&"down", &"left", &"right"]'],
    ['field.get("mode") != "down-right"','field.get("mode") != "down-left-right"'],
    ['(facing == &"right" and offset.x <= 0):','(facing == &"right" and offset.x <= 0) or (facing == &"left" and offset.x >= 0):'],
    ['if seen or event != expected or index == 0 or index == order.size() - 1:','if seen or event != expected or index == 0 or index == order.size() - 1 or (action == &"water" and index + 2 >= order.size()):'],
  ]
  let runtime=withNativeField(base)
  for(const [old,replacement] of patches){
    if(runtime.indexOf(old)<0 || runtime.indexOf(old)!==runtime.lastIndexOf(old)) throw new Error('Cannot attach reviewed three-direction native field runtime')
    runtime=runtime.replace(old,replacement)
  }
  return runtime
}

// Cultivation is separate from both earlier field contracts. Match all source
// anchors exactly; no runtime behavior changes unless explicitly requested.
function withCultivationField(base) {
  const patches = [
    ['var field_wet_texture: Texture2D', `var field_wet_texture: Texture2D
var field_seed_texture: Texture2D
var field_crop_texture: Texture2D
var field_plant_overlays := {}
var field_local_roots := {}`],
    ['            tags.append_array([&"field-dig", &"field-water"])', `            tags.append_array([&"field-dig", &"field-water"])
        if facing == &"down":
            tags.append_array([&"field-plant", &"field-harvest"])`],
    ['        if key == KEY_Q and start_player_dig(&"mine"):\n            get_viewport().set_input_as_handled()', '        if key == KEY_Q:\n            get_viewport().set_input_as_handled()'],
    ['    if field_dig_input != field_water_input and direction.is_zero_approx() and not field_active and not player_digging:\n        start_player_field(&"dig" if field_dig_input else &"water")', `    var field_plant_input := Input.is_action_just_pressed(&"spriteforge_field_plant")
    var field_harvest_input := Input.is_action_just_pressed(&"spriteforge_field_harvest")
    var field_mine_input := Input.is_action_just_pressed(&"spriteforge_field_mine")
    if int(field_dig_input) + int(field_water_input) + int(field_plant_input) + int(field_harvest_input) + int(field_mine_input) == 1 and direction.is_zero_approx() and not field_active and not player_digging:
        if field_mine_input:
            start_player_dig(&"mine")
        var action: StringName = &"dig" if field_dig_input else (&"water" if field_water_input else (&"plant" if field_plant_input else &"harvest"))
        if not field_mine_input:
            start_player_field(action)`],
    ['    # Independent mutable overlay plane.', `    if not set_cultivation(spec, field):
        return false

    # Independent mutable overlay plane.`],
    ['    player_sprite.frame_changed.connect(report_player_field_frame)', `    for entry: Array in [[&"spriteforge_field_plant", KEY_T], [&"spriteforge_field_harvest", KEY_H], [&"spriteforge_field_mine", KEY_Q]]:
        if not InputMap.has_action(entry[0]):
            InputMap.add_action(entry[0])
            var action_key := InputEventKey.new()
            action_key.physical_keycode = entry[1]
            InputMap.action_add_event(entry[0], action_key)
    for cell: Vector2i in field_cells:
        if field_cells[cell] == &"ripe":
            field_soil_mark(cell).texture = field_wet_texture
            field_plant_mark(cell).texture = field_crop_texture
    player_sprite.frame_changed.connect(report_player_field_frame)`],
    ['    return target\n\nfunc start_player_field', `    if field_local_roots.has(action) and anchor != target * TILE + field_local_roots[action]:
        return Vector2i(-1,-1)
    return target

func start_player_field`],
    ['action not in [&"dig", &"water"]:', 'action not in [&"dig", &"water", &"plant", &"harvest"]:'],
    ['    var expected: StringName = &"bare" if action == &"dig" else &"dug"\n    if field_cells.get(target, &"") != expected:', '    if not cultivation_transition(action, field_cells.get(target, &"")):'],
    ['        var expected: String = "dig_ground" if field_action == &"dig" else "pour"', '        var expected: String = {"dig":"dig_ground", "water":"pour", "plant":"plant_seed", "harvest":"harvest_grasp"}[String(field_action)]'],
    ['        var previous: StringName = &"bare" if field_action == &"dig" else &"dug"\n        if Vector2i(player.position.round()) != field_anchor or field_cell_for(field_action_facing, field_action) != field_target or field_cells.get(field_target, &"") != previous:', '        if Vector2i(player.position.round()) != field_anchor or field_cell_for(field_action_facing, field_action) != field_target or not cultivation_transition(field_action, field_cells.get(field_target, &"")):'],
    [`        var mark: Sprite2D = field_overlays.get(field_target)
        if mark == null:
            mark = Sprite2D.new()
            mark.name = "Field_%d_%d" % [field_target.x, field_target.y]
            mark.centered = false
            mark.position = Vector2(field_target * TILE)
            field_layer.add_child(mark)
            field_overlays[field_target] = mark
        mark.texture = field_dug_texture if field_action == &"dig" else field_wet_texture
        field_cells[field_target] = &"dug" if field_action == &"dig" else &"wet"`, `        var previous: StringName = field_cells[field_target]
        if field_action == &"dig":
            field_soil_mark(field_target).texture = field_dug_texture
            field_cells[field_target] = &"dug"
        elif field_action == &"water":
            field_soil_mark(field_target).texture = field_wet_texture
            field_cells[field_target] = &"watered" if previous == &"planted" else &"wet"
        elif field_action == &"plant":
            field_plant_mark(field_target).texture = field_seed_texture
            field_cells[field_target] = &"watered" if previous == &"wet" else &"planted"
        elif field_action == &"harvest":
            var crop: Sprite2D = field_plant_overlays.get(field_target)
            if crop == null:
                return fail("Missing ripe crop overlay.")
            field_plant_overlays.erase(field_target)
            crop.hide()
            crop.queue_free()
            field_cells[field_target] = &"harvested"`],
  ]
  let runtime=withDirectionalField(base)
  for(const [old,replacement] of patches){
    if(runtime.indexOf(old)<0 || runtime.indexOf(old)!==runtime.lastIndexOf(old)) throw new Error('Cannot attach reviewed cultivation field runtime: '+old.slice(0,80))
    runtime=runtime.replace(old,replacement)
  }
  return runtime+`
func field_soil_mark(cell: Vector2i) -> Sprite2D:
    var mark: Sprite2D = field_overlays.get(cell)
    if mark == null:
        mark = Sprite2D.new()
        mark.name = "Field_%d_%d" % [cell.x, cell.y]
        mark.centered = false
        mark.position = Vector2(cell * TILE)
        field_layer.add_child(mark)
        field_overlays[cell] = mark
    return mark

func field_plant_mark(cell: Vector2i) -> Sprite2D:
    var mark: Sprite2D = field_plant_overlays.get(cell)
    if mark == null:
        mark = Sprite2D.new()
        mark.name = "FieldPlant_%d_%d" % [cell.x, cell.y]
        mark.centered = false
        mark.position = Vector2(cell * TILE)
        field_layer.add_child(mark)
        field_plant_overlays[cell] = mark
    return mark

func cultivation_transition(action: StringName, state: StringName) -> bool:
    return (action == &"dig" and state == &"bare") or (action == &"water" and state in [&"dug", &"planted"]) or (action == &"plant" and state in [&"dug", &"wet"]) or (action == &"harvest" and state == &"ripe")

func cultivation_art_ok(art: Image) -> bool:
    if art == null or art.get_size() != Vector2i(TILE,TILE):
        return false
    var occupied := false
    for y in range(TILE):
        for x in range(TILE):
            var alpha := art.get_pixel(x,y).a
            if alpha not in [0.0,1.0] or (alpha > 0 and (x < 4 or y < 4 or x >= TILE - 4 or y >= TILE - 4)):
                return false
            occupied = occupied or alpha == 1.0
    return occupied

func cultivation_load_exact_png(path: String) -> Image:
    # Godot texture import fixes transparent edge RGB automatically. Keep
    # native overlay bytes exact instead of using the imported texture.
    if not FileAccess.file_exists(path):
        return null
    var art := Image.new()
    if art.load_png_from_buffer(FileAccess.get_file_as_bytes(path)) != OK:
        return null
    art.convert(Image.FORMAT_RGBA8)
    return art

func set_cultivation(spec: Dictionary, field: Dictionary) -> bool:
    var cultivation: Variant = field.get("cultivation")
    if not cultivation is Dictionary or cultivation.size() != 4 or cultivation.get("seedImage") != "field-seed.png" or cultivation.get("cropImage") != "field-crop.png":
        return false
    var seed := cultivation_load_exact_png("res://field-seed.png")
    var crop := cultivation_load_exact_png("res://field-crop.png")
    if not cultivation_art_ok(seed) or not cultivation_art_ok(crop) or seed.get_data() == crop.get_data():
        return false
    var seed_count := 0
    for y in range(TILE):
        for x in range(TILE):
            seed_count += int(seed.get_pixel(x,y).a > 0)
    if seed_count != 3:
        return false
    field_seed_texture = ImageTexture.create_from_image(seed)
    field_crop_texture = ImageTexture.create_from_image(crop)
    var ripe: Variant = cultivation.get("ripeCells")
    if not ripe is Array or ripe.size() > field_cells.size():
        return false
    for raw: Variant in ripe:
        if not field_int_point(raw):
            return false
        var cell := Vector2i(raw[0],raw[1])
        if field_cells.get(cell, &"") != &"bare":
            return false
        field_cells[cell] = &"ripe"
    var actions: Variant = cultivation.get("actions")
    if not actions is Dictionary or actions.size() != 2:
        return false
    for facing: StringName in spec.views:
        if facing != &"down" and (spec.views[facing].has("field-plant") or spec.views[facing].has("field-harvest")):
            return false
    var actor_anchor := Vector2i(spec.anchor[0],spec.anchor[1])
    var actor_rect := Rect2i(Vector2i.ZERO, Vector2i(spec.width,spec.height))
    for action: StringName in [&"plant", &"harvest"]:
        var profile: Variant = actions.get(action)
        var expected := "plant_seed" if action == &"plant" else "harvest_grasp"
        if not profile is Dictionary or profile.size() != 3 or profile.get("event") != expected or not field_int_point(profile.get("root")):
            return false
        var root := Vector2i(profile.root[0],profile.root[1])
        if not Rect2i(Vector2i.ZERO,Vector2i(TILE,TILE)).has_point(root):
            return false
        var offsets: Variant = profile.get("offsets")
        if not offsets is Array or offsets.is_empty() or offsets.size() > 128:
            return false
        var contacts: Array[Vector2i] = []
        for raw: Variant in offsets:
            if not field_int_point(raw):
                return false
            var offset := Vector2i(raw[0],raw[1])
            var contact := root + offset
            if contacts.has(offset) or not actor_rect.has_point(actor_anchor + offset) or not Rect2i(Vector2i(4,4), Vector2i(TILE - 8,TILE - 8)).has_point(contact):
                return false
            contacts.append(offset)
        var art: Image = seed if action == &"plant" else crop
        for y in range(TILE):
            for x in range(TILE):
                var p := Vector2i(x,y)
                if (art.get_pixelv(p).a > 0) != contacts.has(p - root):
                    return false
        var tag := StringName("field-" + String(action))
        var animation := player_animation_name(&"down", tag)
        var order: Variant = spec.views["down"].get(tag)
        if not order is Array or order.size() < 3 or order.size() > 32 or not player_sprite.sprite_frames.has_animation(animation):
            return false
        var seen := false
        for index in range(order.size()):
            var frame: Variant = order[index]
            if not frame is Dictionary or frame.get("sound") != null or not integer(frame.get("duration")) or frame.duration < 10 or frame.duration > 60000:
                return false
            var event: Variant = frame.get("event", "")
            if event == null:
                event = ""
            if not event is String:
                return false
            if not event.is_empty():
                if seen or event != expected or index == 0 or index == order.size() - 1 or (action == &"plant" and (index < 2 or index + 3 >= order.size())):
                    return false
                seen = true
        if not seen:
            return false
        field_profiles[&"down"][action] = contacts
        field_local_roots[action] = root
    return true
`
}

// Conditional decorative playback. Each item keeps its own normalized
// millisecond position and swaps textures without moving its native anchor.
function withAnimatedProps(base, rooted=false) {
  const declaration='var props: Array[Sprite2D] = []'
  const append='        props.append(sprite)'
  if(!base.includes(declaration)||!base.includes(append))throw new Error('Animated Godot prop insertion point changed')
  return base.replace(declaration,declaration+`
var live_props: Array[Dictionary] = []
var live_prop_pixels := 0`)
    .replace(append,append+`
        if obj.has("animation") and not register_live_prop(obj, sprite, props.size() - 1):
            return fail("Invalid decorative prop animation.")
`)
    + `
func live_prop_frame(item: Dictionary) -> void:
    var remaining := float(item.time)
    var index := 0
    while remaining >= float(item.durations[index]):
        remaining -= float(item.durations[index])
        index += 1
    if item.frame != index:
        item.frame = index
        item.sprite.texture = item.textures[index]

func advance_live_props(milliseconds: float) -> void:
    if not is_finite(milliseconds) or milliseconds < 0:
        return
    for item: Dictionary in live_props:
        item.time = fmod(float(item.time) + milliseconds, float(item.total))
        live_prop_frame(item)

func _process(delta: float) -> void:
    advance_live_props(delta * 1000.0)

func register_live_prop(obj: Dictionary, sprite: Sprite2D, index: int) -> bool:
    var spec: Variant = obj.get("animation")
    if not spec is Dictionary or spec.get("loop") != true or not spec.get("tag") is String or spec.tag.is_empty() or ${rooted?'not valid_live_root(obj, spec)':'obj.has("collision") or obj.has("collisionFootprints") or obj.has("style")'}:
        return false
    var size := Vector2i(sprite.texture.get_size())
    if not integer(obj.get("width")) or not integer(obj.get("height")) or Vector2i(obj.width, obj.height) != size or size.x < 1 or size.y < 1 or size.x > 256 or size.y > 256:
        return false
    var anchor: Variant = obj.get("anchor")
    if not point(anchor) or not integer(anchor[0]) or not integer(anchor[1]) or anchor[0] < 0 or anchor[1] < 0 or anchor[0] > size.x or anchor[1] > size.y or sprite.offset != -Vector2(anchor[0], anchor[1]):
        return false
    var frames: Variant = spec.get("frames")
    if not frames is Array or frames.size() < 2 or frames.size() > 32:
        return false
    live_prop_pixels += size.x * size.y * frames.size()
    if live_prop_pixels > 16 * 1024 * 1024:
        return false
    var durations: Array[int] = []
    var textures: Array[ImageTexture] = []
    var total := 0
    for j in range(frames.size()):
        var frame: Variant = frames[j]
        var name := "prop-%d-anim-%d.png" % [index, j]
        if not frame is Dictionary or frame.get("image") != name or not integer(frame.get("duration")) or frame.duration < 10 or frame.duration > 60000:
            return false
        var sha: Variant = frame.get("sha256")
        if not sha is String or sha.length() != 64 or not sha.is_valid_hex_number(false) or sha != sha.to_lower():
            return false
        if FileAccess.file_exists("res://" + name) and FileAccess.get_sha256("res://" + name) != sha:
            return false
        # Local source PNGs are authoritative. The default Godot import can
        # extend RGB into fully transparent pixels; use the exact bytes when
        # present and fall back to the resource in a packaged Godot project.
        var art: Image
        if FileAccess.file_exists("res://" + name):
            art = Image.new()
            if art.load_png_from_buffer(FileAccess.get_file_as_bytes("res://" + name)) != OK:
                return false
        else:
            art = load_png("res://" + name)
        if art == null or art.get_size() != size:
            return false
        textures.append(ImageTexture.create_from_image(art))
        durations.append(int(frame.duration))
        total += int(frame.duration)
    var phase: Variant = spec.get("phaseMs")
    if not integer(phase) or phase < 0 or phase >= total:
        return false
    var initial := 0
    var remaining := int(phase)
    while remaining >= durations[initial]:
        remaining -= durations[initial]
        initial += 1
    if obj.get("image") != "prop-%d.png" % index or obj.get("sha256") != frames[initial].sha256:
        return false
    if FileAccess.file_exists("res://" + obj.image) and FileAccess.get_sha256("res://" + obj.image) != obj.sha256:
        return false
    var item := {"index": index, "sprite": sprite, "textures": textures, "durations": durations, "total": total, "time": float(phase), "phase": int(phase), "frame": -1}
    live_props.append(item)
    live_prop_frame(item)
    return true
` + (rooted?`
func valid_live_root(obj: Dictionary, spec: Dictionary) -> bool:
    if not spec.has("collisionMode"):
        return not obj.has("collision") and not obj.has("collisionFootprints") and not obj.has("style")
    if spec.collisionMode != "fixed-root" or obj.has("collision") or obj.has("style"):
        return false
    var boxes: Variant = obj.get("collisionFootprints")
    var a: Variant = obj.get("anchor")
    if not boxes is Array or boxes.size() != 1 or not point(a) or not integer(a[0]) or not integer(a[1]):
        return false
    var b: Variant = boxes[0]
    if not b is Dictionary or b.size() != 4 or not integer(b.get("dx")) or not integer(b.get("dy")) or not integer(b.get("width")) or not integer(b.get("height")):
        return false
    if b.width < 1 or b.width > 64 or b.height < 1 or b.height > 64:
        return false
    var x: float = a[0] + b.dx - b.width / 2.0
    var y: float = a[1] + b.dy - b.height / 2.0
    return integer(x) and integer(y) and x >= 0 and y >= 0 and integer(obj.get("width")) and integer(obj.get("height")) and x + b.width <= obj.width and y + b.height <= obj.height
`:'')
}

export function sceneGodotProjectFiles({ nativeTerrain = false, pathOverlay = false, animatedPlayer = false, explicitWalkSpeed = false, explicitWalkProjectionY = false, eightDirections = false, explicitRunSpeed = false, explicitPropAnchors = false, multiPropFootprints = false, extendedPropFootprints = false, nativeCarry = false, directionalCarry = false, nativeField = false, directionalField = false, cultivationField = false, animatedProps = false, rootedAnimatedProps = false } = {}) {
  const legacy = nativeTerrain ? nativeScript : script
  const anchored = explicitPropAnchors ? withPropAnchors(legacy) : legacy
  const collisionBase = multiPropFootprints ? withPropFootprints(anchored,extendedPropFootprints) : anchored
  const base = pathOverlay ? collisionBase.replace('    world.y_sort_enabled = true', `    var overlay_meta: Variant = data.get("pathOverlay")
    if not overlay_meta is Dictionary or overlay_meta.get("image") != "path-overlay.png" or overlay_meta.get("width") != width or overlay_meta.get("height") != height:
        return fail("Invalid continuous path overlay metadata.")
    var overlay_image := load_png("res://path-overlay.png")
    if overlay_image == null or overlay_image.get_size() != Vector2i(bounds):
        return fail("Continuous path overlay does not match world dimensions.")
    var overlay_sprite := Sprite2D.new()
    overlay_sprite.name = "ContinuousPathOverlay"
    overlay_sprite.centered = false
    overlay_sprite.texture = ImageTexture.create_from_image(overlay_image)
    add_child(overlay_sprite)
    world.y_sort_enabled = true`) : collisionBase
  const animated = animatedPlayer ? withLibraryPlayer(base) : base
  // Keep older exported program bytes and per-engine movement defaults intact.
  // Only the opt-in manifest gets the runtime setting and validation.
  const speedRuntime=explicitWalkSpeed?animated
    .replace('const SPEED := 108.0','const SPEED := 108.0\nvar walk_speed := SPEED')
    .replace('direction.limit_length() * SPEED','direction.limit_length() * walk_speed')
    .replace('    var feet: Variant = spec.get("anchor")',`    var configured_speed: Variant = spec.get("walkSpeed")
    if not number(configured_speed) or configured_speed < 1 or configured_speed > 512:
        return false
    walk_speed = float(configured_speed)
    var feet: Variant = spec.get("anchor")`)
    :animated
  // Projection is an independent opt-in. Normalize ground input before
  // foreshortening the screen Y component; do not re-normalize after scaling.
  // For a reviewed low native speed, detect measured movement instead of
  // requiring a legacy 0.15 px step every physics tick.
  if(explicitWalkProjectionY&&(!explicitWalkSpeed||!animatedPlayer))
    throw new Error('Walk projection Y requires an explicit walk speed and a library player')
  const projectedRuntime=explicitWalkProjectionY?speedRuntime
    .replace('var walk_speed := SPEED','var walk_speed := SPEED\nvar walk_projection_y := 1.0')
    .replace('    player.velocity = direction.limit_length() * walk_speed',`    var movement := direction.limit_length() * walk_speed
    movement.y *= walk_projection_y
    player.velocity = movement`)
    .replace('    walk_speed = float(configured_speed)',`    walk_speed = float(configured_speed)
    var configured_projection_y: Variant = spec.get("walkProjectionY")
    if not number(configured_projection_y) or configured_projection_y < 0.25 or configured_projection_y > 1.0:
        return false
    walk_projection_y = float(configured_projection_y)`)
    .replace('player.position.distance_squared_to(last) > 0.0225','player.position.distance_squared_to(last) > 0.00000001')
    :speedRuntime
  // An explicitly opted-in complete eight-way library actor. Keep the
  // original cardinal generator byte-for-byte for every older scene.
  if(eightDirections&&!animatedPlayer)throw new Error('Eight directions require a library player')
  const runtime=eightDirections?projectedRuntime
    .replace('    if player_directional and (not views is Dictionary or views.size() != 4):',`    if spec.get("directionMode") != "eight" or not player_directional or not views is Dictionary or views.size() != 8:`)
    .replace('    var facings := [&"down", &"left", &"right", &"up"] if player_directional else [&""]',`    var facings := [&"down", &"left", &"right", &"up", &"down-left", &"down-right", &"up-left", &"up-right"]
    for action: StringName in [&"dig", &"mine"]:
        var action_views := 0
        for facing: StringName in facings:
            if not views.get(facing) is Dictionary:
                return false
            if views[facing].has(action):
                action_views += 1
        if action_views != 0 and action_views != 8:
            return false`)
    .replace('func player_direction(direction: Vector2) -> StringName:\n    if absf(direction.x) > absf(direction.y):',`func player_direction(direction: Vector2) -> StringName:
    # Choose from the original ground input, before screen projection.
    if not is_zero_approx(direction.x) and not is_zero_approx(direction.y):
        return StringName(("down-" if direction.y > 0 else "up-") + ("right" if direction.x > 0 else "left"))
    if absf(direction.x) > absf(direction.y):`)
    .replace('var directions_to_check := [Vector2.DOWN, Vector2.LEFT, Vector2.RIGHT, Vector2.UP]',
      'var directions_to_check := [Vector2.DOWN, Vector2.LEFT, Vector2.RIGHT, Vector2.UP, Vector2(-1,1), Vector2(1,1), Vector2(-1,-1), Vector2(1,-1)]')
    .replace('PASS: all four directional walk states','PASS: all eight directional walk states')
    // Eight-way authoring may also use a reviewed low speed without projection.
    .replace('player.position.distance_squared_to(last) > 0.0225','player.position.distance_squared_to(last) > 0.00000001')
    :projectedRuntime
  // Explicit native Run uses the same measured movement, projection, linked-view
  // facing and action lock as Walk. Prior exports are unchanged when omitted.
  if(explicitRunSpeed&&(!explicitWalkSpeed||!animatedPlayer))
    throw new Error('Run requires an explicit walk speed and a linked directional library player')
  const runSource=explicitRunSpeed&&!eightDirections?runtime
    .replace('    if player_directional and (not views is Dictionary or views.size() != 4):',
      '    if not player_directional or not views is Dictionary or views.size() != 4:')
    .replace('player.position.distance_squared_to(last) > 0.0225','player.position.distance_squared_to(last) > 0.00000001')
    :runtime
  const runRuntime=explicitRunSpeed?runSource
    .replace('var walk_speed := SPEED','var walk_speed := SPEED\nvar run_speed := SPEED')
    .replace('    walk_speed = float(configured_speed)',`    walk_speed = float(configured_speed)
    var configured_run_speed: Variant = spec.get("runSpeed")
    if not number(configured_run_speed) or configured_run_speed <= walk_speed or configured_run_speed > 512:
        return false
    run_speed = float(configured_run_speed)
    if not InputMap.has_action(&"spriteforge_run"):
        InputMap.add_action(&"spriteforge_run")
        var run_key := InputEventKey.new()
        run_key.physical_keycode = KEY_SHIFT
        InputMap.action_add_event(&"spriteforge_run", run_key)`)
    .replace('    '+(explicitWalkProjectionY?'var movement := ':'player.velocity = ')+'direction.limit_length() * walk_speed',`    var running := Input.is_action_pressed(&"spriteforge_run") and not direction.is_zero_approx()
    ${explicitWalkProjectionY?'var movement := ':'player.velocity = '}direction.limit_length() * (run_speed if running else walk_speed)`)
    .replace('for tag in [&"idle", &"walk", &"dig", &"mine"]:','for tag in [&"idle", &"walk", &"run", &"dig", &"mine"]:')
    .replace('if not order is Array or order.is_empty():','if not order is Array or order.is_empty() or (tag == &"run" and (order.size() < 2 or order.size() > 32)):')
    .replace('frames.set_animation_loop(animation, tag in [&"idle", &"walk"])','frames.set_animation_loop(animation, tag in [&"idle", &"walk", &"run"])')
    .replace('var clip := &"walk" if player.position.distance_squared_to(last) > 0.00000001 else &"idle"',
      'var clip := (&"run" if running else &"walk") if player.position.distance_squared_to(last) > 0.00000001 else &"idle"')
    :runtime
  if(nativeCarry && (!animatedPlayer || !explicitPropAnchors || !eightDirections || !explicitWalkSpeed || !explicitWalkProjectionY)) throw new Error('Native carry requires an eight-direction library player, explicit speed/projection and reviewed prop anchors')
  if(directionalCarry && !nativeCarry) throw new Error('Directional carry requires the native carry runtime')
  const carryRuntime=directionalCarry?withDirectionalCarry(runRuntime,explicitWalkProjectionY):nativeCarry?withNativeCarry(runRuntime,explicitWalkProjectionY):runRuntime
  if(nativeField && (!nativeTerrain || !animatedPlayer || !eightDirections || !explicitWalkSpeed || !explicitWalkProjectionY || nativeCarry)) throw new Error('Native field requires editable terrain and an eight-direction library player with explicit speed/projection and without native carry')
  if(directionalField && !nativeField) throw new Error('Directional field requires the native field runtime')
  if(cultivationField && !directionalField) throw new Error('Cultivation requires the three-direction native field runtime')
  const fieldRuntime=cultivationField?withCultivationField(carryRuntime):directionalField?withDirectionalField(carryRuntime):nativeField?withNativeField(carryRuntime):carryRuntime
  if(rootedAnimatedProps&&(!animatedProps||!multiPropFootprints))throw new Error('Fixed-root animation needs native footprints')
  if(animatedProps&&(!explicitPropAnchors||nativeCarry||nativeField))throw new Error('Animated decorations need explicit anchors and cannot coexist with carry/field')
  return {
    'project.godot': project,
    'scene-main.tscn': nativeTerrain ? nativeScene : scene,
    'scene-main.gd': animatedProps ? withAnimatedProps(fieldRuntime,rootedAnimatedProps) : fieldRuntime,
  }
}
