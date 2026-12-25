# Real rendered 32x32 Godot SubViewport. No mocked pixel renderer.
extends SceneTree

func _initialize():
	call_deferred("verify")

func vec(v: Array) -> Vector2:
	return Vector2(float(v[0]), float(v[1]))

func collect_nodes(node: Node, bones: Dictionary, parts: Dictionary):
	if node is Bone2D:
		bones[str(node.name)] = node
	if node is Sprite2D:
		parts[str(node.get_meta("layer_id"))] = node
	for child in node.get_children():
		collect_nodes(child, bones, parts)

func rgba(c: Color) -> int:
	return c.to_rgba32()

func compare(actual: Image, expected: Image) -> Dictionary:
	var mismatch := 0
	var alpha_mismatch := 0
	var visible_rgb_mismatch := 0
	for y in range(actual.get_height()):
		for x in range(actual.get_width()):
			var a := actual.get_pixel(x,y)
			var e := expected.get_pixel(x,y)
			if rgba(a) != rgba(e):
				mismatch += 1
			if absf(a.a-e.a) > 0.0001:
				alpha_mismatch += 1
			elif a.a > 0.0 and rgba(a) != rgba(e):
				visible_rgb_mismatch += 1
	return {"rgbaMismatch":mismatch,"alphaMismatch":alpha_mismatch,"bothVisibleRgbMismatch":visible_rgb_mismatch}

func snapshot(viewport: SubViewport) -> Image:
	await process_frame
	await RenderingServer.frame_post_draw
	return viewport.get_texture().get_image()

func verify():
	assert(DisplayServer.get_name() != "headless", "Need actual GPU/software OpenGL framebuffer, not dummy rendering")
	var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://rig-manifest.json"))
	var scene: PackedScene = load("res://actor.tscn")
	var actor: Node2D = scene.instantiate()
	var viewport := SubViewport.new()
	viewport.size = Vector2i(int(data.canvas[0]), int(data.canvas[1]))
	viewport.transparent_bg = true
	viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
	root.add_child(viewport)
	viewport.add_child(actor)
	var bones := {}
	var parts := {}
	collect_nodes(actor, bones, parts)
	assert(bones.size() == data.bones.size() and parts.size() == data.layers.size())
	var expectedSkeleton: Skeleton2D = actor.get_node("Skeleton")
	assert(expectedSkeleton.get_bone_count() == bones.size())
	for i in range(data.bones.size()):
		var spec: Dictionary = data.bones[i]
		var bone: Bone2D = bones[spec.id]
		assert(bone.get_parent() == (expectedSkeleton if int(spec.parent) == -1 else bones[data.bones[int(spec.parent)].id]))
		assert(bone.rest.origin.distance_to(vec(spec.rest)) < 0.000001)
	for spec in data.layers:
		assert(parts[spec.id].get_meta("layer_name") == spec.name)
	var player: AnimationPlayer = actor.get_node("AnimationPlayer")
	player.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL
	var reports: Array = []
	var positions := 0
	var max_error := 0.0
	var max_rotation_error := 0.0
	var order_changes := {}
	var runtime_frames := {}
	var clip_details := []
	var transition_checks := 0
	for clip in data.clips:
		var anim := player.get_animation(StringName(clip.tag))
		assert(anim != null)
		assert(anim.get_meta("source_occurrences") == clip.occurrences)
		assert(anim.get_meta("direction")==clip.direction)
		assert(anim.loop_mode == (Animation.LOOP_LINEAR if clip.loop else Animation.LOOP_NONE))
		var track_count := anim.get_track_count()
		for track in range(track_count):
			assert(anim.track_get_key_count(track) == clip.occurrences.size())
		var elapsed_ms := 0
		player.play(StringName(clip.tag))
		player.advance(0.0)
		var last_time := 0.0
		for occurrence in clip.occurrences:
			var index := int(occurrence.index)
			var frame: Dictionary = data.frames[str(index)]
			var mid_time := (elapsed_ms + int(occurrence.ms)*0.5) / 1000.0
			player.advance(mid_time-last_time)
			last_time=mid_time
			assert(absf(player.current_animation_position-mid_time)<0.00001)
			var actual: Image = await snapshot(viewport)
			for i in range(data.bones.size()):
				var bone: Bone2D = bones[data.bones[i].id]
				var j: Array = frame.boneLocal[i].world
				var native_pos := bone.global_position - Vector2(0.5,0.5)
				max_error = maxf(max_error, native_pos.distance_to(Vector2(float(j[0]),float(j[1]))))
				max_rotation_error = maxf(max_rotation_error, absf(angle_difference(bone.global_rotation,float(j[2]))))
				positions += 1
			var order: Array = []
			for i in range(data.layers.size()):
				var part: Dictionary = frame.parts[i]
				var sprite: Sprite2D = parts[data.layers[i].id]
				assert(sprite.z_index == int(part.order))
				order.append(sprite.z_index)
				assert(sprite.visible == bool(part.visible))
				assert(sprite.texture_filter == CanvasItem.TEXTURE_FILTER_NEAREST)
				assert(sprite.offset.distance_to(vec(part.placement)-vec(part.pivot)-Vector2(0.5,0.5))<0.000001)
				assert(sprite.texture.resource_path=="res://"+part.texture)
				var parent: Node = actor if int(part.bone) == -1 else bones[data.bones[int(part.bone)].id]
				assert(sprite.get_parent()==parent)
			order_changes[str(order)] = true
			var expected := Image.load_from_file(ProjectSettings.globalize_path("res://reference/%d.png" % index))
			var report := compare(actual, expected)
			report["clip"]=clip.tag
			report["frame"]=index
			report["durationMs"]=occurrence.ms
			report["event"]=occurrence.event
			reports.append(report)
			if not runtime_frames.has(index):
				assert(actual.save_png("res://rendered/%d.png" % index)==OK)
				runtime_frames[index] = true
			elapsed_ms += int(occurrence.ms)
		assert(absf(anim.length-elapsed_ms/1000.0)<0.00001)
		player.advance(elapsed_ms/1000.0-last_time+0.001)
		var wrapped := await snapshot(viewport)
		var final_index: int = int(clip.occurrences[0].index) if clip.loop else int(clip.occurrences[-1].index)
		var expected_final := Image.load_from_file(ProjectSettings.globalize_path("res://reference/%d.png" % final_index))
		print("CLIP_END ",clip.tag," pos=",player.current_animation_position," playing=",player.is_playing()," compare=",compare(wrapped,expected_final))
		assert(wrapped.save_png("res://rendered/"+clip.tag+"-wrap.png")==OK)
		assert(int(compare(wrapped,expected_final).rgbaMismatch)==0)
		assert(player.is_playing() == bool(clip.loop))
		transition_checks += 1
		clip_details.append({"tag":clip.tag,"occurrences":clip.occurrences.size(),"ms":elapsed_ms,"tracks":track_count,"loop":clip.loop})
	assert(max_error < 0.0001 and max_rotation_error < 0.00001)
	# Real native edit, not substituting whole-raster frames.
	player.play(&"idle")
	player.pause()
	player.seek(0.05,true)
	var before := await snapshot(viewport)
	var hand: Bone2D = bones["near-upper-arm"]
	var parent_transform := (hand.get_parent() as Node2D).global_transform
	var before_angle := hand.rotation
	hand.rotation += deg_to_rad(25.0)
	var edited := await snapshot(viewport)
	var edit_mismatch := int(compare(edited,before).rgbaMismatch)
	assert(edit_mismatch > 0)
	assert((hand.get_parent() as Node2D).global_transform.is_equal_approx(parent_transform))
	assert(absf(hand.rotation-before_angle-deg_to_rad(25.0))<0.00001)
	assert(before.save_png("res://rendered/edit-before.png")==OK)
	assert(edited.save_png("res://rendered/edit-after.png")==OK)
	hand.rotation = before_angle
	var restored := await snapshot(viewport)
	assert(int(compare(restored,before).rgbaMismatch)==0)
	# Independent native order comparison; actual chosen clips use one effective
	# default order, so explicitly test live occlusion editing against SDK.
	var first: Sprite2D = parts[data.layers[int(data.orderProbe.pair[0])].id]
	var second: Sprite2D = parts[data.layers[int(data.orderProbe.pair[1])].id]
	var first_z := first.z_index
	var second_z := second.z_index
	first.z_index = second_z
	second.z_index = first_z
	var reordered := await snapshot(viewport)
	var reordered_expected := Image.load_from_file(ProjectSettings.globalize_path("res://reference/order-probe.png"))
	assert(int(compare(reordered,reordered_expected).rgbaMismatch)==0)
	assert(int(compare(reordered,before).rgbaMismatch)==int(data.orderProbe.changedPixels))
	assert(reordered.save_png("res://rendered/order-after.png")==OK)
	first.z_index = first_z
	second.z_index = second_z
	var restored_order := await snapshot(viewport)
	assert(int(compare(restored_order,before).rgbaMismatch)==0)
	var exact_count := 0
	var total_mismatch := 0
	for report in reports:
		if int(report.rgbaMismatch)==0:
			exact_count += 1
		total_mismatch += int(report.rgbaMismatch)
	var proof := {"renderer":RenderingServer.get_video_adapter_name(),"display":DisplayServer.get_name(),
		"godotVersion":Engine.get_version_info().string,"skeletonBones":bones.size(),"spriteLayers":parts.size(),
		"sourceAsset":data.sourceAsset,"uniqueFrames":runtime_frames.size(),"occurrences":reports.size(),
		"jointMeasurements":positions,"maxPositionError":max_error,"maxAngleErrorRadians":max_rotation_error,
		"uniqueDrawOrders":order_changes.size(),"manualDrawOrderChangedRgbaPixels":data.orderProbe.changedPixels,
		"manualDrawOrderExact":true,"drawOrderRestoredExact":true,"clipEndLoopChecks":transition_checks,"manualEditChangedRgbaPixels":edit_mismatch,"editRestoredExact":true,
		"exactOccurrenceFrames":exact_count,"totalRgbaMismatchPixels":total_mismatch,
		"totalComparedPixels":reports.size()*int(data.canvas[0])*int(data.canvas[1]),
		"clips":clip_details,"perOccurrence":reports}
	var file := FileAccess.open("res://runtime-proof.json",FileAccess.WRITE)
	file.store_string(JSON.stringify(proof,"  ")+"\n")
	file.close()
	print("PASS native editable Godot FK scene and playback; exact RGBA ", exact_count, "/", reports.size(), " occurrences; mismatched pixels ", total_mismatch)
	quit()
