import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { godotEditableFilenames } from '../core/tileset-godot-project.js'

const verify = `extends SceneTree

func die(message: String) -> void:
    printerr("Native terrain proof: " + message)
    quit(1)

func _initialize() -> void:
    verify.call_deferred()

func read_json(file: String) -> Variant:
    return JSON.parse_string(FileAccess.get_file_as_string("res://" + file))

func verify() -> void:
    var meta: Dictionary = read_json("tileset.json")
    var map: Dictionary = read_json("map.json")
    var packed := ResourceLoader.load("res://terrain-editable.tscn") as PackedScene
    if packed == null:
        return die("Cannot open native editable scene.")
    var layer := packed.instantiate() as TileMapLayer
    if layer == null:
        return die("The native scene root is not a TileMapLayer.")
    root.add_child(layer)
    var tiles := layer.tile_set
    var source := tiles.get_source(0) as TileSetAtlasSource
    var edge_only: bool = meta.system == "edge16"
    var expected_mode := TileSet.TERRAIN_MODE_MATCH_SIDES if edge_only else TileSet.TERRAIN_MODE_MATCH_CORNERS_AND_SIDES
    if tiles.get_terrain_sets_count() != 1 or tiles.get_terrain_set_mode(0) != expected_mode or tiles.get_terrains_count(0) != 1:
        return die("Wrong native terrain set or matching mode.")
    var peers := [
        TileSet.CELL_NEIGHBOR_TOP_SIDE, TileSet.CELL_NEIGHBOR_RIGHT_SIDE,
        TileSet.CELL_NEIGHBOR_BOTTOM_SIDE, TileSet.CELL_NEIGHBOR_LEFT_SIDE,
        TileSet.CELL_NEIGHBOR_TOP_RIGHT_CORNER, TileSet.CELL_NEIGHBOR_BOTTOM_RIGHT_CORNER,
        TileSet.CELL_NEIGHBOR_BOTTOM_LEFT_CORNER, TileSet.CELL_NEIGHBOR_TOP_LEFT_CORNER,
    ]
    var by_id := {}
    var by_coord := {}
    var counts := {}
    var masks := {}
    for entry: Dictionary in meta.tiles:
        if entry.mask != null:
            counts[int(entry.mask)] = counts.get(int(entry.mask), 0) + 1
    var variants := 0
    for entry: Dictionary in meta.tiles:
        var position := Vector2i(entry.col, entry.row)
        if not source.has_tile(position):
            return die("Missing tile in native TileSetAtlasSource.")
        var tile := source.get_tile_data(position, 0)
        by_id[int(entry.id)] = position
        by_coord[position] = entry.mask
        if entry.mask == null:
            if tile.terrain_set != -1:
                return die("Standalone background tile became the foreground brush.")
            continue
        var mask := int(entry.mask)
        masks[mask] = true
        if tile.terrain_set != 0 or tile.terrain != 0:
            return die("Tile has no foreground terrain identity.")
        for bit in range(4 if edge_only else 8):
            var value := 0 if (mask & (1 << bit)) != 0 else -1
            if tile.get_terrain_peering_bit(peers[bit]) != value:
                return die("Wrong native peering bit for mask %d." % mask)
        if not is_equal_approx(tile.probability, 1.0 / counts[mask]):
            return die("Wrong native probability for mask %d." % mask)
        if counts[mask] > 1:
            variants += 1
    if layer.get_used_cells().size() != map.cells.size():
        return die("Placed background/foreground count changed.")
    for i in range(map.cells.size()):
        var cell := Vector2i(i % int(map.width), i / int(map.width))
        if layer.get_cell_source_id(cell) != 0 or layer.get_cell_atlas_coords(cell) != by_id[int(map.cells[i])]:
            return die("Placed map atlas ID changed at cell %d." % i)

    var scratch := TileMapLayer.new()
    scratch.tile_set = tiles
    root.add_child(scratch)
    var painted_variants := {}
    for key: int in masks:
        var tried := {}
        for repetition in range(12 if counts[key] > 1 else 1):
            scratch.clear()
            var cells: Array[Vector2i] = [Vector2i.ZERO]
            for bit in range(4 if edge_only else 8):
                if (key & (1 << bit)) != 0:
                    cells.append(Vector2i(meta.directions[bit][0], meta.directions[bit][1]))
            scratch.set_cells_terrain_connect(cells, 0, 0, false)
            var position := scratch.get_cell_atlas_coords(Vector2i.ZERO)
            if by_coord.get(position) != key:
                return die("Terrain Connect painted mask %s instead of %d." % [by_coord.get(position), key])
            tried[position] = true
        if tried.size() > 1:
            painted_variants[key] = tried.size()
    if variants > 0 and painted_variants.is_empty():
        return die("Terrain Connect never selected a second compatible variant.")
    print("PASS: native editable %s resource retains %d placed cells, all %d Terrain Connect masks, %d weighted compatible tile entries; Godot selected multiple graphics for %d masks." % [meta.system, map.cells.size(), masks.size(), variants, painted_variants.size()])
    quit()
`

if (process.argv.length !== 3) {
  console.error('Usage: node scripts/check-native-godot-terrain.js <tileset-pack.zip>')
  process.exit(2)
}
const project = mkdtempSync(join(tmpdir(), 'spriteforge-native-godot-terrain-'))
try {
  const wanted = new Set(['project.godot','atlas.png','tileset.json','map.json','tileset-main.tscn','tileset-main.gd', ...godotEditableFilenames])
  const files = unzipSync(readFileSync(resolve(process.argv[2])), { filter: ({ name }) => wanted.has(name) })
  for (const name of wanted) {
    if (!files[name]?.length) throw new Error('Native export missing ' + name)
    writeFileSync(join(project, name), files[name])
  }
  writeFileSync(join(project, 'verify.gd'), verify)
  const engine = process.env.GODOT || 'godot'
  for (const command of [['--editor', '--import'], ['--script', 'res://verify.gd']]) {
    const run = spawnSync(engine, ['--headless', '--audio-driver', 'Dummy', '--log-file', join(project, 'godot.log'), '--path', project, ...command], {
      env: { ...process.env, XDG_CACHE_HOME: project, XDG_DATA_HOME: project, XDG_CONFIG_HOME: project },
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
    })
    if (run.error) throw run.error
    if (run.status !== 0 || /^((SCRIPT )?ERROR:)/m.test(run.stderr)) {
      throw new Error('Godot native terrain proof failed:\n' + run.stdout + '\n' + run.stderr)
    }
    if (command[0] === '--script') console.log(run.stdout.trim())
  }
} finally {
  rmSync(project, { recursive: true, force: true })
}
