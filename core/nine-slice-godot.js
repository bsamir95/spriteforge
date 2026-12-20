export function nineSliceGodotFiles(metadata) {
  const { margins, source, target } = metadata
  const { left, top, right, bottom } = margins
  const { width, height } = target
  const proofWidth = width + 37, proofHeight = height + 29
  return {
    'project.godot': `; SpriteForge Nine-Slice proof
config_version=5

[application]
config/name="SpriteForge Nine-Slice"
run/main_scene="res://nine-slice-demo.tscn"

[display]
window/size/viewport_width=${width + proofWidth + 24}
window/size/viewport_height=${proofHeight + 32}

[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
environment/defaults/default_clear_color=Color(0.075, 0.080, 0.105, 1)
`,
    'panel.tscn': `[gd_scene load_steps=2 format=3]

[ext_resource type="Texture2D" path="res://panel.png" id="1_texture"]

[node name="SpriteForgePanel" type="NinePatchRect"]
texture_filter = 1
offset_right = ${width}.0
offset_bottom = ${height}.0
mouse_filter = 2
texture = ExtResource("1_texture")
patch_margin_left = ${left}
patch_margin_top = ${top}
patch_margin_right = ${right}
patch_margin_bottom = ${bottom}
axis_stretch_horizontal = 0
axis_stretch_vertical = 0
draw_center = true
`,
    'nine-slice-demo.tscn': `[gd_scene load_steps=3 format=3]

[ext_resource type="PackedScene" path="res://panel.tscn" id="1_panel"]
[ext_resource type="Script" path="res://nine-slice-proof.gd" id="2_proof"]

[node name="NineSliceProof" type="Control"]
script = ExtResource("2_proof")

[node name="OriginalSize" parent="." instance=ExtResource("1_panel")]
offset_left = 8.0
offset_top = 24.0
offset_right = ${width + 8}.0
offset_bottom = ${height + 24}.0

[node name="LargerSize" parent="." instance=ExtResource("1_panel")]
offset_left = ${width + 16}.0
offset_top = 24.0
offset_right = ${width + proofWidth + 16}.0
offset_bottom = ${proofHeight + 24}.0

[node name="OriginalLabel" type="Label" parent="."]
offset_left = 8.0
offset_right = ${width + 8}.0
text = "${width} × ${height}"

[node name="LargerLabel" type="Label" parent="."]
offset_left = ${width + 16}.0
offset_right = ${width + proofWidth + 16}.0
text = "${proofWidth} × ${proofHeight}"
`,
    'nine-slice-proof.gd': `extends Control

func fail(message: String) -> void:
    push_error(message)
    get_tree().quit(1)

func _ready() -> void:
    if not "--verify" in OS.get_cmdline_user_args():
        return
    var expected_margins := Vector4i(${left}, ${top}, ${right}, ${bottom})
    var base := $OriginalSize as NinePatchRect
    var large := $LargerSize as NinePatchRect
    if base == null or large == null:
        return fail("Expected two native NinePatchRect instances")
    var expected_sizes := [Vector2(${width}, ${height}), Vector2(${proofWidth}, ${proofHeight})]
    var panels := [base, large]
    for i in range(panels.size()):
        var panel: NinePatchRect = panels[i]
        if panel.size != expected_sizes[i] or panel.texture == null or panel.texture.get_size() != Vector2(${source.width}, ${source.height}):
            return fail("Invalid runtime panel size or source texture")
        var margins := Vector4i(panel.patch_margin_left, panel.patch_margin_top, panel.patch_margin_right, panel.patch_margin_bottom)
        if margins != expected_margins:
            return fail("Runtime patch margins differ from the asset metadata")
        if panel.axis_stretch_horizontal != NinePatchRect.AXIS_STRETCH_MODE_STRETCH or panel.axis_stretch_vertical != NinePatchRect.AXIS_STRETCH_MODE_STRETCH:
            return fail("Runtime size proof must use stretch mode")
        if not panel.draw_center or panel.texture_filter != CanvasItem.TEXTURE_FILTER_NEAREST:
            return fail("Expected enabled center and nearest filtering")
    base.size = expected_sizes[1]
    await get_tree().process_frame
    if base.size != expected_sizes[1] or Vector4i(base.patch_margin_left, base.patch_margin_top, base.patch_margin_right, base.patch_margin_bottom) != expected_margins:
        return fail("Resizing unexpectedly changed a patch margin")
    print("PASS: native NinePatchRect uses authored source and margins, two target sizes, and retains patch margins during runtime resize.")
    get_tree().quit(0)
`,
  }
}
