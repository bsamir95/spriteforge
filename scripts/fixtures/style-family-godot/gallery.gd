extends Node2D

const STYLE_LABELS = ["Flat","Cartoon","Color Wash","Ink","Neon"]
const DEFAULT_ROWS = 8
var seen = 0

func fail_with(message: String) -> void:
	push_error(message)
	get_tree().quit(1)

func add_label(value: String, where: Vector2, color := Color("#f5e3ce")) -> void:
	var label = Label.new()
	label.text = value
	label.position = where
	label.modulate = color
	add_child(label)

func _ready() -> void:
	var args := OS.get_cmdline_user_args()
	var viewport_proof = "--verify-style-pack" in args
	var rows := DEFAULT_ROWS
	for arg in args:
		if arg.begins_with("--style-pack-rows="):
			rows = int(arg.get_slice("=", 1))
	if rows < 1 or rows > 12:
		fail_with("Godot proof expects 1–12 style packs")
		return
	add_label("SpriteForge / Linked styles", Vector2(18, 11))
	for j in range(5):
		add_label(STYLE_LABELS[j], Vector2(226 + j * 90, 33))
	for i in range(rows):
		var root := "res://kits/family-%d/" % (i+1)
		var parsed = JSON.parse_string(FileAccess.get_file_as_string(root+"asset.json"))
		if not parsed is Dictionary or parsed.get("schema") != "spriteforge.style-family-pack.v1":
			fail_with("Missing or invalid style package at row %d" % i)
			return
		var manifest: Dictionary = parsed
		var pivot := Vector2(manifest.pivot.px[0], manifest.pivot.px[1])
		var size := Vector2i(manifest.canvas.width, manifest.canvas.height)
		if manifest.styles.size() != 5:
			fail_with("Expected five variant entries")
			return
		add_label(manifest.name, Vector2(15, 85+84*i), Color("#d1ddd8"))
		var signatures := {}
		for j in range(5):
			var variant: Dictionary = manifest.styles[j]
			var png_bytes := FileAccess.get_file_as_bytes(root+variant.png)
			var image := Image.new()
			if image.load_png_from_buffer(png_bytes) != OK or image.get_size() != size or image.get_pixel(0,0).a != 0.0:
				fail_with("PNG failed dimensional or alpha check in " + manifest.name)
				return
			var actual := image.get_used_rect()
			if actual != Rect2i(variant.bounds.x,variant.bounds.y,variant.bounds.w,variant.bounds.h):
				fail_with("PNG opaque bounds do not match the pack manifest")
				return
			var hash := image.get_data().hex_encode().sha256_text()
			if signatures.has(hash):
				fail_with("Styles were not all distinct")
				return
			signatures[hash] = true
			var sprite := Sprite2D.new()
			sprite.centered = false
			sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			sprite.texture = ImageTexture.create_from_image(image)
			sprite.position = Vector2(250+90*j,121+84*i)
			sprite.offset = -pivot
			add_child(sprite)
			if not sprite.to_global(pivot+sprite.offset).is_equal_approx(sprite.global_position):
				fail_with("Godot Sprite2D pivot did not preserve the common anchor")
				return
			seen += 1
	print("Loaded %d linked styles in Godot; all textures, bounds and pivot placements verified." % seen)
	if viewport_proof:
		get_tree().quit(0)
