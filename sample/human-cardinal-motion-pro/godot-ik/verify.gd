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
	var controller = actor.get_node("LiveIK")
	# As soon as this fresh scene loads, authored input targets can solve the
	# initial clip pose without requiring any AnimationPlayer key evaluation.
	assert(controller.solve_now(),controller.last_error)
	var initial := await snapshot(viewport)
	var initial_index := int(data.clips[0].occurrences[0].index)
	assert(int(compare(initial,Image.load_from_file(ProjectSettings.globalize_path("res://reference/%d.png" % initial_index))).rgbaMismatch)==0)
	var max_contact_error := 0.0
	var max_align_error := 0.0
	var contact_count := 0
	var aligned_count := 0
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
			var track_path := String(anim.track_get_path(track))
			if track_path.ends_with(":rotation") or track_path.ends_with(":position"):
				assert(track_path.begins_with("LiveIK/"),"Unexpected baked Bone2D transform track")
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
			assert(controller.solve_now(),controller.last_error)
			assert(controller.last_order == frame.chainOrder)
			var actual: Image = await snapshot(viewport)
			assert(controller.last_error=="",controller.last_error)
			for contact in frame.contacts:
				var chain: Dictionary
				for c in data.chains:
					if c.id==contact.chainId: chain=c; break
				var end: Bone2D = bones[data.bones[int(chain.end)].id]
				var point := end.global_position-Vector2(0.5,0.5)
				max_contact_error=maxf(max_contact_error,point.distance_to(vec(contact.target)))
				contact_count+=1
				var target = frame.ikTargets[contact.chainId]
				if target is Dictionary and target.align:
					max_align_error=maxf(max_align_error,absf(angle_difference(end.global_rotation,bones[target.boneId].global_rotation)))
					aligned_count+=1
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
		assert(controller.solve_now(),controller.last_error)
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
	assert(max_contact_error<0.00001 and max_align_error<0.00001)
	# Edit actual inputs while paused at source frame 27. Runtime re-solves
	# dependent far-grip and leaves the independent planted feet untouched.
	var probes: Array = []
	var pickup: Dictionary = data.clips[0]
	var probe_time := 0.0
	for occurrence in pickup.occurrences:
		if int(occurrence.index)==27:
			probe_time+=float(occurrence.ms)*0.0005
			break
		probe_time+=float(occurrence.ms)*0.001
	player.play(&"floor-pickup")
	player.advance(0.0)
	player.pause()
	player.seek(probe_time,true)
	assert(controller.solve_now(),controller.last_error)
	var before := await snapshot(viewport)
	assert(before.save_png("res://rendered/edit-before.png")==OK)
	var fixed_near_foot: Vector2 = bones["near-foot"].global_position
	var fixed_far_foot: Vector2 = bones["far-foot"].global_position
	for probe in data.probes:
		var input = controller.get_node("IK_"+str(probe.chainId))
		var old: Vector2=input.position
		input.position+=vec(probe.delta)
		assert(controller.solve_now(),controller.last_error)
		var edited:=await snapshot(viewport)
		assert(fixed_near_foot.distance_to(bones["near-foot"].global_position)<0.00001)
		assert(fixed_far_foot.distance_to(bones["far-foot"].global_position)<0.00001)
		var expected_image:=Image.load_from_file(ProjectSettings.globalize_path("res://reference/"+str(probe.name)+"-probe.png"))
		var result:=compare(edited,expected_image)
		var count:=int(compare(edited,before).rgbaMismatch)
		assert(count>0 and count==int(probe.changedPixels) and int(result.rgbaMismatch)==0)
		var residual:=0.0
		for contact in probe.contacts:
			for chain in data.chains:
				if chain.id==contact.chainId:
					residual=maxf(residual,(bones[data.bones[int(chain.end)].id].global_position-Vector2(0.5,0.5)).distance_to(vec(contact.target)))
		assert(residual<0.00001)
		assert(edited.save_png("res://rendered/"+str(probe.name)+"-probe.png")==OK)
		input.position=old
		assert(controller.solve_now())
		var restored:=await snapshot(viewport)
		assert(int(compare(restored,before).rgbaMismatch)==0)
		probes.append({"name":probe.name,"changedPixels":count,"expectedMismatch":result.rgbaMismatch,
			"maxContactError":residual,"restoredExact":true,"independentFeetExact":true})
	var bad_input = controller.get_node("IK_near-grip")
	var previous: Vector2 = bad_input.position
	bad_input.position=Vector2(500,500)
	assert(not controller.solve_now() and controller.last_error.begins_with("unreachable"))
	var rejected:=await snapshot(viewport)
	assert(int(compare(rejected,before).rgbaMismatch)==0)
	bad_input.position=previous
	assert(controller.solve_now())
	var exact_count := 0
	var total_mismatch := 0
	for report in reports:
		if int(report.rgbaMismatch)==0:
			exact_count += 1
		total_mismatch += int(report.rgbaMismatch)
	var proof := {"initialPoseExact":true,"noSolvedBoneTransformTracks":true,"renderer":RenderingServer.get_video_adapter_name(),"display":DisplayServer.get_name(),
		"godotVersion":Engine.get_version_info().string,"skeletonBones":bones.size(),"spriteLayers":parts.size(),
		"sourceAsset":data.sourceAsset,"uniqueFrames":runtime_frames.size(),"occurrences":reports.size(),
		"jointMeasurements":positions,"maxPositionError":max_error,"maxAngleErrorRadians":max_rotation_error,
		"uniqueDrawOrders":order_changes.size(),"clipEndLoopChecks":transition_checks,
		"contactMeasurements":contact_count,"maxContactError":max_contact_error,"alignedMeasurements":aligned_count,
		"maxAlignmentErrorRadians":max_align_error,"targetEditProbes":probes,"unreachableTargetRejectedNoWrite":true,
		"exactOccurrenceFrames":exact_count,"totalRgbaMismatchPixels":total_mismatch,
		"totalComparedPixels":reports.size()*int(data.canvas[0])*int(data.canvas[1]),
		"clips":clip_details,"perOccurrence":reports}
	var file := FileAccess.open("res://runtime-proof.json",FileAccess.WRITE)
	file.store_string(JSON.stringify(proof,"  ")+"\n")
	file.close()
	assert(exact_count==reports.size() and total_mismatch==0)
	print("PASS native editable Godot live IK scene and playback; exact RGBA ", exact_count, "/", reports.size(), " occurrences; mismatched pixels ", total_mismatch)
	quit()
