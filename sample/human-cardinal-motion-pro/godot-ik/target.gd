# Live target input. Position is native canvas coordinates or a reference-bone
# local offset, selected by reference_index. Only these inputs are keyframed.
extends Node2D
@export var active: bool = false
@export var reference_index: int = -1
@export var align: bool = false
