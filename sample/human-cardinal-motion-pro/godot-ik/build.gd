# An independent editable live IK Godot pilot, not a replacement export.
extends SceneTree

func _initialize():
	call_deferred("build")

func vec(v: Array) -> Vector2:
	return Vector2(float(v[0]), float(v[1]))

func add_owned(parent: Node, child: Node, actor: Node):
	parent.add_child(child)
	child.owner = actor

func value_track(anim: Animation, path: NodePath) -> int:
	var i := anim.add_track(Animation.TYPE_VALUE)
	anim.track_set_path(i, path)
	anim.track_set_interpolation_type(i, Animation.INTERPOLATION_NEAREST)
	anim.value_track_set_update_mode(i, Animation.UPDATE_DISCRETE)
	return i

func build():
	var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://rig-manifest.json"))
	var actor := Node2D.new()
	actor.name = "Actor"
	# Native SpriteForge sample convention uses integer pixel centers.
	# Godot raster samples centers at k+0.5; include this translation once.
	actor.position = Vector2(0.5, 0.5)
	actor.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	actor.set_meta("native_canvas", manifest.canvas)
	actor.set_meta("native_pivot", manifest.pivot)
	actor.set_meta("native_anchor", manifest.anchor)
	actor.set_meta("source_asset_id", manifest.sourceAsset)
	var skeleton := Skeleton2D.new()
	skeleton.name = "Skeleton"
	add_owned(actor, skeleton, actor)
	var bones: Array[Bone2D] = []
	for spec in manifest.bones:
		var bone := Bone2D.new()
		bone.name = spec.id
		bone.position = vec(spec.rest)
		bone.rest = Transform2D(0.0, bone.position)
		bone.set_autocalculate_length_and_angle(false)
		bone.set_length(1.0)
		add_owned(skeleton if int(spec.parent) == -1 else bones[int(spec.parent)], bone, actor)
		bones.append(bone)
	# Bones with children use first child rest direction for editor handles.
	for i in range(bones.size()):
		for spec in manifest.bones:
			if int(spec.parent) == i:
				var offset := vec(spec.rest)
				bones[i].set_length(offset.length())
				bones[i].set_bone_angle(offset.angle())
				break
	var sprites: Array[Sprite2D] = []
	var neutral: Dictionary = manifest.frames[str(int(manifest.clips[0].occurrences[0].index))]
	for i in range(manifest.layers.size()):
		var part: Dictionary = neutral.parts[i]
		var sprite := Sprite2D.new()
		sprite.name = "Part_%02d" % i
		sprite.set_meta("layer_id", manifest.layers[i].id)
		sprite.set_meta("layer_name", manifest.layers[i].name)
		sprite.set_meta("pivot", part.pivot)
		sprite.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sprite.centered = false
		sprite.offset = vec(part.placement) - vec(part.pivot) - Vector2(0.5, 0.5)
		sprite.z_as_relative = false
		sprite.z_index = int(part.order)
		sprite.visible = bool(part.visible)
		sprite.texture = load("res://" + part.texture)
		add_owned(actor if int(part.bone) == -1 else bones[int(part.bone)], sprite, actor)
		sprites.append(sprite)
	var controller := Node.new()
	controller.name = "LiveIK"
	controller.set_script(load("res://live_ik.gd"))
	add_owned(actor, controller, actor)
	var fk_inputs: Array[Node2D] = []
	var ik_targets: Array[Node2D] = []
	for i in range(bones.size()):
		var input := Node2D.new()
		input.name = "FK_" + str(manifest.bones[i].id)
		input.position=vec(neutral.boneLocal[i].position)
		input.rotation=float(neutral.boneLocal[i].rotation)
		add_owned(controller,input,actor)
		fk_inputs.append(input)
		controller.bone_paths.append(controller.get_path_to(bones[i]))
		controller.input_paths.append(controller.get_path_to(input))
		controller.parents.append(int(manifest.bones[i].parent))
	for chain in manifest.chains:
		var target := Node2D.new()
		target.name = "IK_" + str(chain.id)
		target.set_script(load("res://target.gd"))
		var first_target = neutral.ikTargets.get(chain.id)
		target.active=first_target!=null
		if first_target is Array:
			target.position=vec(first_target)
		elif first_target is Dictionary:
			target.position=vec(first_target.offset)
			target.align=bool(first_target.get("align",false))
			for b in range(manifest.bones.size()):
				if manifest.bones[b].id==first_target.boneId: target.reference_index=b; break
		add_owned(controller,target,actor)
		ik_targets.append(target)
		controller.target_paths.append(controller.get_path_to(target))
		controller.chains.append(chain)
	var player := AnimationPlayer.new()
	player.name = "AnimationPlayer"
	player.root_node = NodePath("..")
	add_owned(actor, player, actor)
	var library := AnimationLibrary.new()
	for clip in manifest.clips:
		var anim := Animation.new()
		anim.resource_name = clip.tag
		anim.loop_mode = Animation.LOOP_LINEAR if clip.loop else Animation.LOOP_NONE
		anim.set_meta("source_occurrences", clip.occurrences)
		anim.set_meta("direction", clip.direction)
		var bone_tracks: Array = []
		for input in fk_inputs:
			var node_path := String(actor.get_path_to(input))
			bone_tracks.append([
				value_track(anim, NodePath(node_path + ":position")),
				value_track(anim, NodePath(node_path + ":rotation"))
			])
		var ik_tracks: Array = []
		for target in ik_targets:
			var node_path := String(actor.get_path_to(target))
			ik_tracks.append([value_track(anim,NodePath(node_path+":position")),value_track(anim,NodePath(node_path+":active")),
				value_track(anim,NodePath(node_path+":reference_index")),value_track(anim,NodePath(node_path+":align"))])
		var sprite_tracks: Array = []
		for sprite in sprites:
			var node_path := String(actor.get_path_to(sprite))
			sprite_tracks.append([
				value_track(anim, NodePath(node_path + ":offset")),
				value_track(anim, NodePath(node_path + ":texture")),
				value_track(anim, NodePath(node_path + ":visible")),
				value_track(anim, NodePath(node_path + ":z_index"))
			])
		var elapsed_ms := 0
		for occurrence in clip.occurrences:
			var time := elapsed_ms / 1000.0
			var frame: Dictionary = manifest.frames[str(int(occurrence.index))]
			for i in range(bones.size()):
				anim.track_insert_key(bone_tracks[i][0], time, vec(frame.boneLocal[i].position))
				anim.track_insert_key(bone_tracks[i][1], time, float(frame.boneLocal[i].rotation))
			for i in range(ik_targets.size()):
				var ik = frame.ikTargets.get(manifest.chains[i].id)
				var enabled := ik != null
				var reference := -1
				var alignment := false
				var point := Vector2.ZERO
				if enabled:
					if ik is Array: point=vec(ik)
					else:
						point=vec(ik.offset)
						for b in range(manifest.bones.size()):
							if manifest.bones[b].id==ik.boneId: reference=b; break
						assert(reference>=0)
						alignment=bool(ik.get("align",false))
				anim.track_insert_key(ik_tracks[i][0],time,point)
				anim.track_insert_key(ik_tracks[i][1],time,enabled)
				anim.track_insert_key(ik_tracks[i][2],time,reference)
				anim.track_insert_key(ik_tracks[i][3],time,alignment)
			for i in range(sprites.size()):
				var part: Dictionary = frame.parts[i]
				anim.track_insert_key(sprite_tracks[i][0], time, vec(part.placement) - vec(part.pivot) - Vector2(0.5,0.5))
				anim.track_insert_key(sprite_tracks[i][1], time, load("res://" + part.texture))
				anim.track_insert_key(sprite_tracks[i][2], time, bool(part.visible))
				anim.track_insert_key(sprite_tracks[i][3], time, int(part.order))
			elapsed_ms += int(occurrence.ms)
		anim.length = elapsed_ms / 1000.0
		library.add_animation(StringName(clip.tag), anim)
	player.add_animation_library(&"", library)
	var packed := PackedScene.new()
	var pack_status := packed.pack(actor)
	assert(pack_status == OK)
	assert(ResourceSaver.save(packed, "res://actor.tscn") == OK)
	print("PASS editable scene packed: ", bones.size(), " Bone2D / ", sprites.size(), " Sprite2D / ", manifest.clips.size(), " AnimationPlayer animations")
	actor.free()
	quit()
