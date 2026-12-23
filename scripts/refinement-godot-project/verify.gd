extends SceneTree

func _initialize():
    verify.call_deferred()

func fail(reason):
    printerr("FAIL: " + reason)
    quit(1)

func rgba_digest(data):
    var h = HashingContext.new()
    h.start(HashingContext.HASH_SHA256)
    h.update(data)
    return h.finish().hex_encode()

func verify():
    var args = OS.get_cmdline_user_args()
    if args.size() != 1: return fail("missing pack")
    var directory = args[0]
    var shapes = []
    var bodies = []
    for slot in ["01", "02"]:
        var path = directory.path_join(slot)
        var meta = JSON.parse_string(FileAccess.get_file_as_string(path.path_join("asset.json")))
        var image = Image.load_from_file(path.path_join("asset.png"))
        if image == null: return fail("PNG load")
        image.convert(Image.FORMAT_RGBA8)
        var dim = Vector2(meta.width,meta.height)
        if image.get_size() != Vector2i(dim): return fail("native dimensions")
        if FileAccess.get_sha256(path.path_join("asset.png")) != meta.sha256.png: return fail("PNG SHA")
        if rgba_digest(image.get_data()) != meta.sha256.rgba: return fail("decoded RGBA SHA")
        var expected_palette = 27 if slot=="01" else 20
        if meta.palette.colors.size() != expected_palette: return fail("palette metadata count")
        var alpha = 0
        for y in range(image.get_height()):
            for x in range(image.get_width()):
                var a = image.get_pixel(x,y).a
                if a>0.0 and a<1.0: alpha+=1
        if alpha != meta.alpha.partial or alpha != 165: return fail("native partial alpha")
        var pivot = Vector2(meta.pivot[0],meta.pivot[1])
        var anchor = Vector2(100,100) if slot=="01" else Vector2(250,100)
        var sprite = Sprite2D.new()
        sprite.texture = ImageTexture.create_from_image(image)
        sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
        sprite.position = anchor
        sprite.centered = false
        sprite.offset = -pivot
        root.add_child(sprite)
        if sprite.get_rect() != Rect2(-pivot,dim) or sprite.global_scale != Vector2.ONE: return fail("native pixel rectangle")
        if sprite.to_global(Vector2.ZERO) != anchor: return fail("pivot world attachment")
        var c = meta.collision
        var relative = Rect2(Vector2(c.x,c.y)-pivot,Vector2(c.width,c.height))
        shapes.append(relative)
        var body = StaticBody2D.new()
        body.position = anchor
        var collision = CollisionShape2D.new()
        var rect = RectangleShape2D.new()
        rect.size = relative.size
        collision.shape = rect
        collision.position = relative.position + relative.size/2
        body.add_child(collision)
        root.add_child(body)
        bodies.append(body)
        print("PASS ", slot, ": actual image ", dim, ", native texel 1:1, pivot ", pivot, ", collision rel ",relative,", alpha ",alpha,", RGBA SHA ", meta.sha256.rgba)
    if shapes[0] != shapes[1]: return fail("relative collider differs after crop")
    await physics_frame
    await physics_frame
    var space = root.world_2d.direct_space_state
    for body in bodies:
        var center = body.position
        var hit = space.intersect_ray(PhysicsRayQueryParameters2D.create(center+Vector2(-35,-6),center+Vector2(35,-6)))
        if hit.is_empty() or hit.collider != body: return fail("real solid body not hit")
        if not space.intersect_ray(PhysicsRayQueryParameters2D.create(center+Vector2(-35,5),center+Vector2(35,5))).is_empty(): return fail("clear path unexpectedly blocked")
        print("PASS physics: body hit ", hit.position, ", route below footprint clear")
    print("PASS: both exact imported PNGs and authored collision geometry unchanged relative to pivot; headless Godot only.")
    quit(0)
