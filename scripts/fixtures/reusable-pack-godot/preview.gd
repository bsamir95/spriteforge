extends SceneTree

const PAPER := Color("#202d3b")
const CARD := Color("#14202c")
const TEXT := Color("#e4edf4")
const QUIET := Color("#a3bac8")
const MINT := Color("#7fe0bf")
const PIXEL_MARGIN := 4
var cards: Array[Dictionary] = []

func _initialize() -> void:
    validate.call_deferred()

func fail(reason: String) -> void:
    printerr("Spriteforge pack runtime fixture: " + reason)
    quit(1)

func add_label(message: String, pos: Vector2i, size: int, color: Color, max_width := 0) -> void:
    var label := Label.new()
    label.text = message
    label.position = pos
    label.add_theme_font_size_override("font_size", size)
    label.add_theme_color_override("font_color", color)
    if max_width > 0:
        label.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
        label.size.x = max_width
    root.add_child(label)

func rectangle(color: Color, bounds: Rect2i) -> void:
    var block := ColorRect.new()
    block.color = color
    block.position = bounds.position
    block.size = bounds.size
    root.add_child(block)

func number(value: Variant) -> bool:
    return typeof(value) == TYPE_INT or (typeof(value) == TYPE_FLOAT and is_finite(value))

func integer(value: Variant) -> bool:
    return number(value) and floor(value) == value

func read_json(path: String) -> Variant:
    if not FileAccess.file_exists(path):
        return null
    return JSON.parse_string(FileAccess.get_file_as_string(path))

func same_color(actual: Color, expected: Color) -> bool:
    return absf(actual.r - expected.r) < 0.02 and absf(actual.g - expected.g) < 0.02 and absf(actual.b - expected.b) < 0.02

func place(texture: Texture2D, cell: Rect2i, pivot: Vector2, magnification: int) -> Dictionary:
    rectangle(PAPER, cell)
    var image_size := Vector2i(texture.get_size()) * magnification
    var origin := cell.position + (cell.size - image_size) / 2
    var anchor := Vector2(origin) + pivot * magnification
    var sprite := Sprite2D.new()
    sprite.texture = texture
    sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    sprite.centered = false
    sprite.offset = -pivot
    sprite.position = anchor
    sprite.scale = Vector2.ONE * float(magnification)
    root.add_child(sprite)
    # Pivot guides stay outside the asset canvas, including edge pivots.
    rectangle(MINT, Rect2i(roundi(anchor.x), cell.end.y - 3, 2, 3))
    rectangle(MINT, Rect2i(cell.end.x - 3, roundi(anchor.y), 3, 2))
    return {
        "origin": origin,
        "scale": magnification,
        "aligned": sprite.to_global(Vector2.ZERO).is_equal_approx(anchor) and
            sprite.to_global(sprite.offset).is_equal_approx(Vector2(origin)),
    }

func add_card(entry: Dictionary, i: int, count: int) -> bool:
    var columns := 3 if count <= 6 else 4
    var width := 296 if columns == 3 else 213
    var visual_height := 160 if columns == 3 else 104
    var card_height := visual_height + 57
    var xy := Vector2i(20 + (i % columns) * (width + 10), 100 + (i / columns) * (card_height + 12))
    var dim: Vector2i = entry.image.get_size()
    var cell_width := (width - 24) / 2
    if dim.x > cell_width - PIXEL_MARGIN * 2 or dim.y > visual_height - PIXEL_MARGIN * 2:
        return false
    var pivot: Vector2 = entry.pivot
    var texture := ImageTexture.create_from_image(entry.image)
    var zoom := 2 if dim.x * 2 <= cell_width - PIXEL_MARGIN * 2 and dim.y * 2 <= visual_height - PIXEL_MARGIN * 2 else 1
    rectangle(CARD, Rect2i(xy, Vector2i(width, card_height)))
    add_label("%02d  %s" % [i + 1, entry.name], xy + Vector2i(9, 5), 16, TEXT, width - 18)
    var xy1 := xy + Vector2i(9, 28)
    var xy2 := xy1 + Vector2i(cell_width + 10, 0)
    var a := place(texture, Rect2i(xy1, Vector2i(cell_width, visual_height)), pivot, 1)
    var b := place(texture, Rect2i(xy2, Vector2i(cell_width, visual_height)), pivot, zoom)
    add_label("%d×%d px  ·  P %s,%s" % [dim.x, dim.y, str(pivot.x), str(pivot.y)], xy1 + Vector2i(0, visual_height + 4), 13, QUIET, width - 56)
    add_label("1× | %d×" % zoom, xy2 + Vector2i(cell_width - 42, visual_height + 4), 13, MINT)
    entry.placements = [a, b]
    return a.aligned and b.aligned

func check_pixels(captured: Image, card: Dictionary) -> bool:
    var source: Image = card.image
    for placement in card.placements:
        var origin: Vector2i = placement.origin
        var factor: int = placement.scale
        for y in range(source.get_height()):
            for x in range(source.get_width()):
                var expected := PAPER.blend(source.get_pixel(x, y))
                for by in range(factor):
                    for bx in range(factor):
                        var dest := origin + Vector2i(x * factor + bx, y * factor + by)
                        if not same_color(captured.get_pixelv(dest), expected):
                            return false
    return true

func validate() -> void:
    var args := OS.get_cmdline_user_args()
    if args.is_empty():
        return fail("Missing unpacked pack directory.")
    var directory := args[0]
    var manifest: Variant = read_json(directory.path_join("manifest.json"))
    if not manifest is Dictionary or manifest.get("schemaVersion") != 1:
        return fail("Expected a schema 1 pack manifest.")
    var entries: Variant = manifest.get("assets")
    if not entries is Array or entries.is_empty() or entries.size() > 12:
        return fail("Manifest must list 1–12 assets.")
    for i in range(entries.size()):
        var entry: Variant = entries[i]
        var prefix := "%02d/" % (i + 1)
        if not entry is Dictionary or entry.get("image") != prefix + "asset.png" or entry.get("metadata") != prefix + "asset.json":
            return fail("Unexpected pack paths or manifest order at " + prefix)
        var meta: Variant = read_json(directory.path_join(entry.metadata))
        if not meta is Dictionary or meta.get("schemaVersion") != 1 or meta.get("image") != "asset.png":
            return fail(prefix + "invalid asset metadata.")
        var width: Variant = meta.get("width")
        var height: Variant = meta.get("height")
        var coords: Variant = meta.get("pivot")
        if not integer(width) or not integer(height) or width <= 0 or height <= 0:
            return fail(prefix + "invalid dimensions.")
        if not coords is Array or coords.size() != 2 or not number(coords[0]) or not number(coords[1]):
            return fail(prefix + "invalid pivot.")
        if coords[0] < 0 or coords[0] > width or coords[1] < 0 or coords[1] > height:
            return fail(prefix + "pivot outside canvas.")
        var path := directory.path_join(entry.image)
        if not FileAccess.file_exists(path):
            return fail(prefix + "missing PNG.")
        var image := Image.load_from_file(path)
        if image == null or image.get_size() != Vector2i(width, height):
            return fail(prefix + "PNG dimensions do not match metadata.")
        if image.get_used_rect().has_area() == false:
            return fail(prefix + "asset is fully transparent.")
        cards.append({"image": image, "name": str(meta.get("name", "Asset")), "pivot": Vector2(coords[0], coords[1])})
    add_label("SPRITEFORGE   /   GODOT 4", Vector2i(26, 16), 16, MINT)
    add_label("Reusable inventory pack", Vector2i(26, 36), 29, TEXT)
    add_label("%d sprites  ·  ordered manifest  ·  native pixels  ·  mint ticks mark pivots" % cards.size(), Vector2i(26, 72), 15, QUIET)
    for i in range(cards.size()):
        if not add_card(cards[i], i, cards.size()):
            return fail("Slot %02d cannot fit this sprite at 1× or align its pivot." % (i + 1))
        print("PASS %02d: %s %s pivot %s" % [i + 1, cards[i].name, cards[i].image.get_size(), cards[i].pivot])
    if args.size() > 1:
        if DisplayServer.get_name() == "headless":
            return fail("Viewport capture requires a non-headless display.")
        await RenderingServer.frame_post_draw
        var captured := root.get_texture().get_image()
        if captured == null or captured.is_empty():
            return fail("No actual viewport texture available.")
        for card in cards:
            if not check_pixels(captured, card):
                return fail("Live viewport pixels differ from source: " + card.name)
        if captured.save_png(args[1]) != OK:
            return fail("Could not save the rendered inventory PNG.")
        print("PASS: every Godot viewport pixel in both views for all %d sprites: %s" % [cards.size(), args[1]])
    quit()
