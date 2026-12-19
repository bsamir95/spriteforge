import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const verification = `extends SceneTree

func die(message: String) -> void:
    printerr("Native Scene Editor: " + message)
    quit(1)

func _initialize() -> void:
    verify.call_deferred()

func discard(node: Node) -> void:
    # The runtime has not entered the tree; free the pre-allocated controller
    # nodes which otherwise have no parent to free them.
    for key in ["world", "player"]:
        var attached: Variant = node.get(key)
        if attached is Node and attached.get_parent() == null:
            attached.free()
    node.free()

func verify() -> void:
    var manifest: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://scene.json"))
    var original := ResourceLoader.load("res://scene-main.tscn") as PackedScene
    if original == null:
        return die("Could not open native playable main scene.")
    var playable := original.instantiate()
    var child := playable.get_node_or_null("Terrain") as TileMapLayer
    if child == null or child.owner != playable or child.scene_file_path != "res://terrain-editable.tscn":
        discard(playable)
        return die("The playable scene does not reference the editable terrain subscene.")
    discard(playable)
    var terrain_scene := ResourceLoader.load("res://terrain-editable.tscn") as PackedScene
    if terrain_scene == null:
        return die("Could not reopen the editable Terrain source.")
    var native := terrain_scene.instantiate() as TileMapLayer
    if native == null:
        return die("Editable Terrain source is not a TileMapLayer.")
    var tiles := native.tile_set
    var source := tiles.get_source(0) as TileSetAtlasSource
    var limits := Rect2i(Vector2i(1, 1), Vector2i(int(manifest.width) / 32 - 2, int(manifest.height) / 32 - 2))
    var forbidden := {}
    forbidden[Vector2i(manifest.spawn[0], manifest.spawn[1])] = true
    for cell in manifest.blocked:
        forbidden[Vector2i(cell[0], cell[1])] = true
    for prop in manifest.props:
        var coord := Vector2i(floori(prop.x / 32.0), floori(prop.y / 32.0))
        for dy in range(-1, 2):
            for dx in range(-1, 2):
                forbidden[coord + Vector2i(dx, dy)] = true

    var edit: Array[Vector2i] = []
    var endpoint := Vector2i.ZERO
    var direction := Vector2i.ZERO
    var side := TileSet.CELL_NEIGHBOR_RIGHT_SIDE
    var reverse := TileSet.CELL_NEIGHBOR_LEFT_SIDE
    var directions: Array[Vector2i] = [Vector2i.RIGHT, Vector2i.DOWN, Vector2i.LEFT, Vector2i.UP]
    var sides := [TileSet.CELL_NEIGHBOR_RIGHT_SIDE, TileSet.CELL_NEIGHBOR_BOTTOM_SIDE,
        TileSet.CELL_NEIGHBOR_LEFT_SIDE, TileSet.CELL_NEIGHBOR_TOP_SIDE]
    for run in [3, 2, 1]:
        for y in range(limits.position.y, limits.end.y):
            for x in range(limits.position.x, limits.end.x):
                var old := Vector2i(x, y)
                var old_atlas := native.get_cell_atlas_coords(old)
                if forbidden.has(old) or old_atlas.x < 0 or source.get_tile_data(old_atlas, 0).terrain != 0:
                    continue
                for d in range(directions.size()):
                    var dir := directions[d]
                    var target: Array[Vector2i] = []
                    for step in range(1, run + 1):
                        var cell := old + dir * step
                        if not limits.has_point(cell) or forbidden.has(cell):
                            break
                        var pos := native.get_cell_atlas_coords(cell)
                        if pos.x < 0 or source.get_tile_data(pos, 0).terrain >= 0:
                            break
                        target.append(cell)
                    if target.size() == run and source.get_tile_data(old_atlas, 0).get_terrain_peering_bit(sides[d]) == -1:
                        edit = target
                        endpoint = old
                        direction = dir
                        side = sides[d]
                        reverse = sides[(d + 2) % 4]
                        break
                if not edit.is_empty():
                    break
            if not edit.is_empty():
                break
        if not edit.is_empty():
            break
    if edit.is_empty():
        native.free()
        return die("Representative fixture needs an existing endpoint with an adjacent safe background cell.")
    var before := native.tile_map_data.duplicate()
    var old_atlas := native.get_cell_atlas_coords(endpoint)
    var stroke: Array[Vector2i] = [endpoint]
    stroke.append_array(edit)
    native.set_cells_terrain_connect(stroke, 0, 0, false)
    if native.tile_map_data == before:
        native.free()
        return die("Terrain Connect produced no brush change.")
    var painted := {}
    for cell in stroke:
        var actual := native.get_cell_atlas_coords(cell)
        if actual.x < 0 or source.get_tile_data(actual, 0).terrain != 0:
            native.free()
            return die("Terrain Connect did not paint all foreground stroke cells.")
        painted[cell] = actual
    var revised := native.get_cell_atlas_coords(endpoint)
    var first := native.get_cell_atlas_coords(endpoint + direction)
    if revised == old_atlas or source.get_tile_data(revised, 0).get_terrain_peering_bit(side) != 0 or source.get_tile_data(first, 0).get_terrain_peering_bit(reverse) != 0:
        native.free()
        return die("The old endpoint and the first new cell did not acquire reciprocal connecting peering bits.")
    var packed := PackedScene.new()
    if packed.pack(native) != OK or ResourceSaver.save(packed, "res://terrain-editable.tscn") != OK:
        native.free()
        return die("Could not save edited Terrain source.")
    native.free()
    var edited := ResourceLoader.load("res://scene-main.tscn", "", ResourceLoader.CACHE_MODE_IGNORE_DEEP) as PackedScene
    if edited == null:
        return die("Could not reopen original playable main scene.")
    var reopened := edited.instantiate()
    var reopened_map := reopened.get_node_or_null("Terrain") as TileMapLayer
    var same: bool = reopened.get_script() != null and reopened_map != null
    if same:
        for cell in painted:
            same = same and reopened_map.get_cell_atlas_coords(cell) == painted[cell]
    discard(reopened)
    if not same:
        return die("Main scene reload lost the connected terrain extension or playable controller.")
    print("PASS: native Terrain Connect extended old road endpoint %s into %s, confirmed reciprocal peering, saved terrain-editable.tscn and recovered the exact tile IDs from the original main scene." % [endpoint, edit])
    quit()
`

export function verifyNativeSceneEdit({ godot, baseArgs, project, env }) {
  const manifest = join(project, 'scene.json')
  const before = readFileSync(manifest)
  writeFileSync(join(project, 'verify-native-edit.gd'), verification)
  for (const command of [['--editor', '--import'], ['--script', 'res://verify-native-edit.gd']]) {
    const run = spawnSync(godot, ['--headless', ...baseArgs, ...command], { env, encoding: 'utf8', timeout: 60_000, windowsHide: true })
    if (run.error) throw run.error
    if (run.status !== 0 || /^((SCRIPT )?ERROR:)/m.test(run.stderr + "\n" + run.stdout)) {
      throw new Error('Native playable terrain proof failed:\n' + run.stdout + '\n' + run.stderr)
    }
    if (command[0] === '--script') console.log(run.stdout.trim())
  }
  if (!readFileSync(manifest).equals(before)) throw new Error('Terrain scene edit changed the prop, spawn, or blocker manifest')
  console.log('PASS: scene.json is byte-identical after native terrain edit and scene reload.')
}
