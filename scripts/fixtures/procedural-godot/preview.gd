extends SceneTree

const BG := Color("#17202c")
const TEXT := Color("#dfe9ee")
const MUTED := Color("#9db6c2")
const ACCENT := Color("#78ddbb")
const NATIVE_CELL := Rect2i(30, 112, 208, 224)
const ZOOM_CELL := Rect2i(256, 112, 354, 224)

func _initialize() -> void:
    validate.call_deferred()

func fail(reason: String) -> void:
    printerr("Spriteforge runtime fixture: " + reason)
    quit(1)

func is_integer(value: Variant) -> bool:
    return typeof(value) == TYPE_INT or (typeof(value) == TYPE_FLOAT and is_finite(value) and floor(value) == value)

func add_label(message: String, pos: Vector2i, size: int, color: Color) -> void:
    var label := Label.new()
    label.text = message
    label.position = pos
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    root.add_child(label)

func rect(color: Color, bounds: Rect2i) -> void:
    var block := ColorRect.new()
    block.color = color
    block.position = bounds.position
    block.size = bounds.size
    root.add_child(block)

func place(texture: Texture2D, cell: Rect2i, pivot: Vector2i, magnification: int) -> Sprite2D:
    rect(BG, cell)
    var top_left: Vector2i = cell.position + (cell.size - Vector2i(texture.get_size()) * magnification) / 2
    var anchor := top_left + pivot * magnification
    var sprite := Sprite2D.new()
    sprite.texture = texture
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sprite.centered = false
    sprite.offset = -Vector2(pivot)
    sprite.position = anchor
    sprite.scale = Vector2.ONE * float(magnification)
    root.add_child(sprite)
    # Frame ruler indicates the pivot without drawing over source pixels.
    rect(ACCENT, Rect2i(anchor.x - 1, cell.end.y - 4, 3, 4))
    rect(ACCENT, Rect2i(cell.end.x - 4, anchor.y - 1, 4, 3))
    return sprite

func matches(actual: Color, expected: Color) -> bool:
    return absf(actual.r - expected.r) < 0.02 and absf(actual.g - expected.g) < 0.02 and absf(actual.b - expected.b) < 0.02

func validate() -> void:
    var args := OS.get_cmdline_user_args()
    if args.is_empty():
        return fail("Missing asset directory.")
    var png_path := args[0].path_join("asset.png")
    var json_path := args[0].path_join("asset.json")
    if not FileAccess.file_exists(png_path) or not FileAccess.file_exists(json_path):
        return fail("asset.png and asset.json are both required.")
    var metadata: Variant = JSON.parse_string(FileAccess.get_file_as_string(json_path))
    if not metadata is Dictionary or metadata.get("schemaVersion") != 1:
        return fail("Expected a JSON object with schemaVersion 1.")
    var width: Variant = metadata.get("width")
    var height: Variant = metadata.get("height")
    if not is_integer(width) or not is_integer(height) or width < 1 or height < 1:
        return fail("Invalid width or height.")
    var point: Variant = metadata.get("pivot")
    if not point is Array or point.size() != 2 or not is_integer(point[0]) or not is_integer(point[1]):
        return fail("Pivot must contain two pixel coordinates.")
    var image := Image.load_from_file(png_path)
    if image == null or image.get_size() != Vector2i(width, height):
        return fail("PNG dimensions do not match asset metadata.")
    var pivot := Vector2i(point[0], point[1])
    if pivot.x < 0 or pivot.y < 0 or pivot.x >= image.get_width() or pivot.y >= image.get_height():
        return fail("Pivot is outside native pixel bounds.")
    var native := image.get_size()
    if native.x > NATIVE_CELL.size.x - 8 or native.y > NATIVE_CELL.size.y - 8:
        return fail("Asset is too large for this native-size fixture.")
    var sample := Vector2i.ZERO
    var alpha := 0.0
    for y in range(native.y):
        for x in range(native.x):
            var a := image.get_pixel(x, y).a
            if a > alpha:
                alpha = a
                sample = Vector2i(x, y)
    if alpha <= 0:
        return fail("PNG has no visible pixel to validate.")
    var magnification := mini(6, floori(minf(float(ZOOM_CELL.size.x - 8) / native.x, float(ZOOM_CELL.size.y - 8) / native.y)))
    var texture := ImageTexture.create_from_image(image)
    add_label("SPRITEFORGE   /   GODOT 4", Vector2i(30, 24), 18, ACCENT)
    add_label("Runtime asset import", Vector2i(30, 47), 29, TEXT)
    add_label("Native 1×", Vector2i(30, 86), 16, MUTED)
    add_label("Nearest pixel preview  %d×" % magnification, Vector2i(256, 86), 16, MUTED)
    var native_sprite := place(texture, NATIVE_CELL, pivot, 1)
    var zoom_sprite := place(texture, ZOOM_CELL, pivot, magnification)
    var detail := "%d × %d px   |   Pivot (%d, %d) from top left" % [native.x, native.y, pivot.x, pivot.y]
    add_label(detail, Vector2i(30, 352), 17, TEXT)
    add_label("Texture loaded from raw PNG • green ticks mark the pivot", Vector2i(30, 380), 15, MUTED)
    if native_sprite.to_global(Vector2(pivot) + native_sprite.offset) != native_sprite.position or zoom_sprite.to_global(Vector2(pivot) + zoom_sprite.offset) != zoom_sprite.position:
        return fail("Sprite placement does not align pivot to the scene anchor.")
    print("PASS: PNG %dx%d, pivot (%d,%d), native and %dx placement; source pixel at (%d,%d)." % [native.x, native.y, pivot.x, pivot.y, magnification, sample.x, sample.y])
    if args.size() > 1:
        if DisplayServer.get_name() == "headless":
            return fail("Viewport capture requires a non-headless display.")
        await RenderingServer.frame_post_draw
        var captured := root.get_texture().get_image()
        if captured == null or captured.is_empty():
            return fail("No live viewport texture was available.")
        var native_origin := Vector2i(native_sprite.to_global(native_sprite.offset))
        var zoom_origin := Vector2i(zoom_sprite.to_global(zoom_sprite.offset))
        for y in range(native.y):
            for x in range(native.x):
                var pos := Vector2i(x, y)
                var color := BG.blend(image.get_pixelv(pos))
                if not matches(captured.get_pixelv(native_origin + pos), color):
                    return fail("Native rendered pixel differs from PNG at %s." % [pos])
                for block_y in range(magnification):
                    for block_x in range(magnification):
                        var rendered := zoom_origin + pos * magnification + Vector2i(block_x, block_y)
                        if not matches(captured.get_pixelv(rendered), color):
                            return fail("Nearest-neighbor block differs from PNG at %s." % [pos])
        if captured.save_png(args[1]) != OK:
            return fail("Could not save viewport PNG.")
        print("PASS: all live viewport pixels and nearest-neighbor blocks: " + args[1])
    quit()
