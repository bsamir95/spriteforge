// Static Godot 4 project included in exported Tileset Creator pilot packs.
const project = `config_version=5

[application]
config/name="Spriteforge tileset demo"
run/main_scene="res://tileset-main.tscn"

[display]
window/size/viewport_width=640
window/size/viewport_height=480

[rendering]
renderer/rendering_method="gl_compatibility"
textures/default_filters/use_nearest_mipmap_filter=false
`

const scene = `[gd_scene load_steps=2 format=3]

[ext_resource type="Script" path="res://tileset-main.gd" id="1"]

[node name="SpriteforgeTilesetDemo" type="Node"]
script = ExtResource("1")
`

const script = `extends Node

func fail(reason: String) -> void:
    printerr("Spriteforge tileset demo: " + reason)
    get_tree().quit(1)

func is_whole(value: Variant) -> bool:
    return typeof(value) == TYPE_INT or (typeof(value) == TYPE_FLOAT and is_finite(value) and floor(value) == value)

func positive(value: Variant) -> bool:
    return is_whole(value) and value > 0

func object_file(path: String) -> Variant:
    if not FileAccess.file_exists(path):
        return null
    return JSON.parse_string(FileAccess.get_file_as_string(path))

func _ready() -> void:
    var grid: Variant = object_file("res://map.json")
    var meta: Variant = object_file("res://tileset.json")
    if not meta is Dictionary or not grid is Dictionary or meta.get("schemaVersion") != 1 or grid.get("schemaVersion") != 1:
        return fail("Missing or unsupported manifest JSON.")
    if meta.get("tileSize") != 32 or grid.get("tileSize") != 32:
        return fail("Expected native 32 px tiles.")
    var tile_size := Vector2i(32, 32)
    var cols: Variant = meta.get("columns")
    var rows: Variant = meta.get("rows")
    var width: Variant = grid.get("width")
    var height: Variant = grid.get("height")
    if not positive(cols) or not positive(rows) or not positive(width) or not positive(height):
        return fail("Invalid atlas or map dimensions.")
    if cols > 128 or rows > 128 or width > 128 or height > 128:
        return fail("Atlas or map exceeds demo limits.")
    var entries: Variant = meta.get("tiles")
    var cells: Variant = grid.get("cells")
    if not entries is Array or entries.is_empty() or not cells is Array or cells.size() != int(width * height):
        return fail("Missing tile entries or incorrect row-major cell count.")

    var image := Image.load_from_file("res://atlas.png")
    if image == null or image.get_size() != Vector2i(cols, rows) * tile_size:
        return fail("Atlas PNG dimensions disagree with the manifest.")
    var source := TileSetAtlasSource.new()
    source.texture = ImageTexture.create_from_image(image)
    source.texture_region_size = tile_size
    var coords := {}
    var used := {}
    for tile: Variant in entries:
        if not tile is Dictionary:
            return fail("Tile entries must be objects.")
        var id: Variant = tile.get("id")
        var col: Variant = tile.get("col")
        var row: Variant = tile.get("row")
        if not is_whole(id) or id < 0 or not is_whole(col) or not is_whole(row) or col < 0 or row < 0 or col >= cols or row >= rows:
            return fail("Invalid atlas tile ID or coordinates.")
        var pos := Vector2i(col, row)
        if coords.has(int(id)) or used.has(pos):
            return fail("Duplicate tile ID or atlas position.")
        coords[int(id)] = pos
        used[pos] = true
        source.create_tile(pos)
    var tiles := TileSet.new()
    tiles.tile_size = tile_size
    var source_id := tiles.add_source(source, 0)
    var map := TileMapLayer.new()
    map.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    map.tile_set = tiles
    for i in range(cells.size()):
        if not is_whole(cells[i]) or not coords.has(int(cells[i])):
            return fail("Unknown tile ID at map cell %d." % i)
        var cell := Vector2i(i % int(width), i / int(width))
        map.set_cell(cell, source_id, coords[int(cells[i])])
        if map.get_cell_source_id(cell) != source_id or map.get_cell_atlas_coords(cell) != coords[int(cells[i])]:
            return fail("TileMapLayer disagrees with map data at cell %d." % i)
    if map.get_used_cells().size() != cells.size():
        return fail("TileMapLayer cell count changed.")

    var pixel_size := Vector2i(width, height) * tile_size
    var viewport := SubViewport.new()
    viewport.size = pixel_size
    viewport.transparent_bg = true
    viewport.render_target_update_mode = SubViewport.UPDATE_ALWAYS
    add_child(viewport)
    viewport.add_child(map)
    var display := TextureRect.new()
    display.texture = viewport.get_texture()
    display.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
    display.mouse_filter = Control.MOUSE_FILTER_IGNORE
    add_child(display)
    get_window().size = pixel_size
    print("PASS: Godot TileMapLayer %dx%d, %d live cells, %d atlas tiles, %dx%d native pixels." % [width, height, cells.size(), coords.size(), pixel_size.x, pixel_size.y])

    var args := OS.get_cmdline_user_args()
    if args.is_empty():
        return
    if args == PackedStringArray(["--verify"]):
        get_tree().quit()
        return
    if args.size() != 2 or args[0] != "--screenshot":
        return fail("Unsupported arguments.")
    if DisplayServer.get_name() == "headless":
        return fail("Screenshot verification requires a display.")
    await RenderingServer.frame_post_draw
    var drawn := viewport.get_texture().get_image()
    var expected := Image.load_from_file("res://preview.png")
    if drawn == null or expected == null or drawn.get_size() != pixel_size or expected.get_size() != pixel_size:
        return fail("Viewport or reference preview has incorrect dimensions.")
    drawn.convert(Image.FORMAT_RGBA8)
    expected.convert(Image.FORMAT_RGBA8)
    if drawn.get_data() != expected.get_data():
        for y in range(pixel_size.y):
            for x in range(pixel_size.x):
                if drawn.get_pixel(x, y) != expected.get_pixel(x, y):
                    return fail("Viewport differs from preview at (%d,%d): %s != %s." % [x, y, drawn.get_pixel(x, y), expected.get_pixel(x, y)])
        return fail("Viewport bytes differ from preview.")
    if drawn.save_png(args[1]) != OK:
        return fail("Failed to save captured viewport.")
    print("PASS: exact RGBA parity for all %d actual rendered viewport pixels: %s" % [pixel_size.x * pixel_size.y, args[1]])
    get_tree().quit()
`

export const godotEditableFilenames = ['terrain-editable.tres', 'terrain-editable.tscn']

const godotNeighbors = [
  'top_side', 'right_side', 'bottom_side', 'left_side',
  'top_right_corner', 'bottom_right_corner', 'bottom_left_corner', 'top_left_corner',
]

function editableTileset(meta) {
  const patternWeights = new Map()
  for (const { mask } of meta.tiles) {
    if (mask !== null) patternWeights.set(mask, (patternWeights.get(mask) ?? 0) + 1)
  }
  const lines = [
    '[gd_resource type="TileSet" load_steps=3 format=3]',
    '',
    '[ext_resource type="Texture2D" path="res://atlas.png" id="1"]',
    '',
    '[sub_resource type="TileSetAtlasSource" id="TerrainAtlas"]',
    'texture = ExtResource("1")',
    'texture_region_size = Vector2i(32, 32)',
  ]
  for (const { col, row, mask } of meta.tiles) {
    const key = col + ':' + row + '/0'
    lines.push(key + ' = 0')
    if (mask === null) continue
    lines.push(key + '/terrain_set = 0', key + '/terrain = 0')
    const weight = patternWeights.get(mask)
    if (weight > 1) lines.push(key + '/probability = ' + (1 / weight))
    for (const [bit, neighbor] of godotNeighbors.entries()) {
      if (bit >= 4 && meta.system === 'edge16') break
      // Missing bits stay at Godot's native empty terrain ID (-1).
      if (mask & (1 << bit)) lines.push(key + '/terrains_peering_bit/' + neighbor + ' = 0')
    }
  }
  const material = meta.recipe?.foreground || 'Terrain'
  const name = meta.authored ? 'Foreground' : meta.recipe?.rendererRevision === 6 && material === 'stone' ? 'Flagstone' : material.charAt(0).toUpperCase() + material.slice(1)
  const color = material === 'soil' ? '0.60, 0.38, 0.24'
    : material === 'stone' ? '0.66, 0.62, 0.49'
      : '0.35, 0.63, 0.41'
  lines.push(
    '',
    '[resource]',
    'tile_size = Vector2i(32, 32)',
    'terrain_set_0/mode = ' + (meta.system === 'edge16' ? 2 : 0),
    'terrain_set_0/terrain_0/name = ' + JSON.stringify(name),
    'terrain_set_0/terrain_0/color = Color(' + color + ', 1)',
    'sources/0 = SubResource("TerrainAtlas")',
    '',
  )
  return lines.join('\n')
}

function editableMap(meta, map) {
  const byId = new Map(meta.tiles.map(tile => [tile.id, tile]))
  // Godot 4 TileMapLayer packed format 0: uint16 header, then six little
  // endian signed 16-bit fields per cell: x, y, source, atlas x/y, alternative.
  const data = Buffer.alloc(2 + map.cells.length * 12)
  for (const [i, id] of map.cells.entries()) {
    const tile = byId.get(id)
    if (!tile) throw new Error('Unknown native Godot atlas tile ID ' + id)
    const fields = [i % map.width, Math.floor(i / map.width), 0, tile.col, tile.row, 0]
    for (const [j, value] of fields.entries()) data.writeInt16LE(value, 2 + i * 12 + j * 2)
  }
  return [
    '[gd_scene load_steps=2 format=3]',
    '',
    '[ext_resource type="TileSet" path="res://terrain-editable.tres" id="1"]',
    '',
    '[node name="Terrain" type="TileMapLayer"]',
    'texture_filter = 1',
    'tile_map_data = PackedByteArray(' + [...data].join(', ') + ')',
    'tile_set = ExtResource("1")',
    '',
  ].join('\n')
}

export function tilesetGodotProjectFiles(tileset, map) {
  const files = { 'project.godot': project, 'tileset-main.tscn': scene, 'tileset-main.gd': script }
  if (!tileset || !map) return files
  if (tileset.system !== 'blob47' && tileset.system !== 'edge16') throw new Error('Unsupported native Godot terrain system')
  return {
    ...files,
    [godotEditableFilenames[0]]: editableTileset(tileset),
    [godotEditableFilenames[1]]: editableMap(tileset, map),
  }
}
