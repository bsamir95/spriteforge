# Source-only Godot CanvasTexture assignment probe.
# Headless dummy renderer: verifies data loading/wiring, not rendered lighting.
extends SceneTree

func _initialize():
	var args = OS.get_cmdline_user_args()
	if args.size() != 2:
		quit(2)
		return
	var diffuse := Image.load_from_file(args[0])
	var normal := Image.load_from_file(args[1])
	if diffuse == null or normal == null or diffuse.get_size() != normal.get_size():
		quit(3)
		return
	var size := diffuse.get_size()
	var known := 0
	for y in range(size.y):
		for x in range(size.x):
			var a := diffuse.get_pixel(x,y)
			var n := normal.get_pixel(x,y)
			if not is_equal_approx(a.a,n.a):
				quit(4)
				return
			if n.a > 0.0 and n.b > 0.5 and (abs(n.r - 128.0/255.0) > 0.01 or abs(n.g - 128.0/255.0) > 0.01):
				known += 1
	if known == 0:
		quit(5)
		return
	var d := ImageTexture.create_from_image(diffuse)
	var n := ImageTexture.create_from_image(normal)
	var canvas := CanvasTexture.new()
	canvas.diffuse_texture = d
	canvas.normal_texture = n
	var sprite := Sprite2D.new()
	sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	sprite.texture = canvas
	root.add_child(sprite)
	var light := DirectionalLight2D.new()
	light.rotation_degrees = -45.0
	root.add_child(light)
	if sprite.texture != canvas or canvas.diffuse_texture != d or canvas.normal_texture != n:
		quit(6)
		return
	print(JSON.stringify({"engine":Engine.get_version_info().string,"size":[size.x,size.y],"knownSlopedPixels":known,"canvasTextureBound":true,"directionalLightNode":true,"visualFramebufferVerified":false}))
	quit()
