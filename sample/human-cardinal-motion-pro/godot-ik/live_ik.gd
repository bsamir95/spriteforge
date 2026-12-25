# Bounded runtime analytic IK pilot for original SpriteForge rigid sprite parts.
# No Godot experimental modification stack dependency or baked solved rotations.
extends Node

@export var bone_paths: Array[NodePath] = []
@export var input_paths: Array[NodePath] = []
@export var target_paths: Array[NodePath] = []
@export var parents: Array[int] = []
@export var chains: Array[Dictionary] = []
var last_error := ""
var last_order: Array[String] = []

func _ready():
	process_priority = 100
	solve_now()

func _process(_delta: float):
	solve_now()

func within(index: int, root_idx: int) -> bool:
	while index >= 0:
		if index == root_idx: return true
		index = parents[index]
	return false

func calculate(index: int, offsets: Array, local_angles: Array, world_cache: Dictionary) -> Array:
	if world_cache.has(index): return world_cache[index]
	var p: Array = [0.0,0.0,0.0] if parents[index] < 0 else calculate(parents[index],offsets,local_angles,world_cache)
	var off: Array = offsets[index]
	var x: float = off[0]
	var y: float = off[1]
	var result := [p[0]+x*cos(p[2])-y*sin(p[2]), p[1]+x*sin(p[2])+y*cos(p[2]),p[2]+local_angles[index]]
	world_cache[index] = result
	return result

func invalid(message: String) -> bool:
	last_error=message
	return false

func solve_now() -> bool:
	last_error=""
	last_order=[]
	if bone_paths.size()!=input_paths.size() or bone_paths.size()!=parents.size() or chains.size()!=target_paths.size():
		return invalid("inconsistent authored hierarchy")
	var offsets: Array = []
	var local_angles: Array = []
	for path in input_paths:
		var input: Node2D = get_node(path)
		offsets.append([float(input.position.x),float(input.position.y)])
		local_angles.append(float(input.rotation))
	var active: Array[int] = []
	for i in range(chains.size()):
		var target = get_node(target_paths[i])
		if target.active: active.append(i)
	var ordered: Array[int] = []
	var pending := active.duplicate()
	# Topological order determined by parent and live reference dependencies,
	# not by a preserved order from the original solved pose.
	while not pending.is_empty():
		var chosen := -1
		for i in pending:
			var dependent := false
			var target = get_node(target_paths[i])
			var reference: int = target.reference_index
			if reference < -1 or reference >= parents.size(): return invalid("unknown target reference")
			var upper: int = chains[i].upper
			for other in pending:
				var other_upper: int = chains[other].upper
				if within(reference,other_upper) or within(parents[upper],other_upper):
					dependent=true
					break
			if not dependent:
				chosen=i
				break
		if chosen == -1: return invalid("IK cycle")
		ordered.append(chosen)
		pending.erase(chosen)
	var world_cache := {}
	for i in ordered:
		var spec: Dictionary = chains[i]
		last_order.append(str(spec.id))
		var target = get_node(target_paths[i])
		var upper: int = spec.upper
		var lower: int = spec.lower
		var end: int = spec.end
		if parents[lower]!=upper or parents[end]!=lower: return invalid("unsupported chain topology")
		var start: Array = calculate(upper,offsets,local_angles,world_cache)
		var reference: Array = []
		var tx: float = target.position.x
		var ty: float = target.position.y
		if target.reference_index >= 0:
			reference=calculate(target.reference_index,offsets,local_angles,world_cache)
			var x := tx; var y := ty
			tx=reference[0]+x*cos(reference[2])-y*sin(reference[2])
			ty=reference[1]+x*sin(reference[2])+y*cos(reference[2])
		var ax: float=offsets[lower][0]; var ay: float=offsets[lower][1]
		var bx: float=offsets[end][0]; var by: float=offsets[end][1]
		var a:=sqrt(ax*ax+ay*ay); var b:=sqrt(bx*bx+by*by)
		if a<=0.0 or b<=0.0: return invalid("zero length segment")
		var dx: float=tx-start[0]; var dy: float=ty-start[1]
		var dist:=sqrt(dx*dx+dy*dy)
		# Pilot rejects genuinely unreachable targets instead of silently
		# pinning to a different point and claiming successful contact.
		if dist > a+b+0.00001 or dist < absf(a-b)-0.00001: return invalid("unreachable target "+str(spec.id))
		var axis: float=atan2(dy,dx) if dist>0.0 else start[2]+atan2(ay,ax)
		var d:=clampf(dist,maxf(absf(a-b),0.00000001),a+b)
		var cosine:=clampf((a*a+d*d-b*b)/(2.0*a*d),-1,1)
		var theta:=axis+float(spec.bend)*acos(cosine)
		var phi:=atan2(d*sin(axis)-a*sin(theta),d*cos(axis)-a*cos(theta))
		var upper_world:=theta-atan2(ay,ax)
		var lower_world:=phi-atan2(by,bx)
		var parent_angle: float=0.0 if parents[upper]<0 else calculate(parents[upper],offsets,local_angles,world_cache)[2]
		local_angles[upper]=upper_world-parent_angle
		local_angles[lower]=lower_world-upper_world
		if not reference.is_empty() and target.align: local_angles[end]=reference[2]-lower_world
		world_cache.clear()
	# Commit only after the complete graph is solved. On failure preserve the
	# previous rendered pose, never partially mutate Bone2D transforms.
	for i in range(bone_paths.size()):
		var bone: Bone2D = get_node(bone_paths[i])
		bone.position=Vector2(offsets[i][0],offsets[i][1])
		bone.rotation=local_angles[i]
	return true
