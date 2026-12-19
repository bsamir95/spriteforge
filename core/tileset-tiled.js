import { jsonFile } from './pack.js'

const order = [1, 16, 2, 32, 4, 64, 8, 128]
const labels = { grass: ['Grass', '#72934f'], water: ['Water', '#326474'], stone: ['Mossy Stone', '#857b64'], soil: ['Soil', '#91704f'] }

function terrainSets(tileset) {
  const { system, tiles, recipe } = tileset
  if (!['edge16', 'blob47'].includes(system)) return []
  const { foreground, background } = recipe
  const full = system === 'edge16' ? 15 : 255
  const center = tiles.find(({ mask, material }) => mask === full && material === foreground)
  const base = tiles.find(({ mask, material }) => mask == null && material === background)
  if (!center || !base || !labels[foreground] || !labels[background]) return []
  const mixed = system === 'blob47'
  const fromUser = !!tileset.authored || recipe.rendererRevision === 4
  const fgName = fromUser ? 'Foreground' : recipe.rendererRevision === 6 && foreground === 'stone' ? 'Flagstone' : labels[foreground][0]
  const bgName = fromUser ? 'Background' : labels[background][0]
  const color = (material, tile) => {
    const [, color] = labels[material]
    const name = material === foreground ? fgName : bgName
    return { name, color, tile, probability: 1 }
  }
  // Tiled Wang IDs alternate edge and corner clockwise from the north.
  // Connection bits are relative to the foreground. Mask zero has the
  // same surrounding signature as plain background but visible material
  // in the middle: leave it as a manual isolated-foreground stamp so
  // the Terrain Brush never scatters islands while painting background.
  return [{
    name: fgName + ' / ' + bgName,
    type: mixed ? 'mixed' : 'edge',
    tile: center.id,
    colors: [color(foreground, center.id), color(background, base.id)],
    wangtiles: tiles.flatMap(({ id, mask, material }) => {
      if (!(material === background && mask == null || material === foreground && Number.isInteger(mask) && mask > 0))
        return []
      const bits = mask ?? 0
      return [{ tileid: id, wangid: order.map((bit, index) =>
        !mixed && index % 2 ? 0 : bits & bit ? 1 : 2) }]
    }),
  }]
}

// Native Tiled JSON map and inline image tileset:
// https://doc.mapeditor.org/en/stable/reference/json-map-format/
// A canonical local ID maps to GID firstgid + ID, with no flip flags:
// https://doc.mapeditor.org/en/stable/reference/global-tile-ids/
export function tilesetTiledFiles(tileset, map) {
  const { tileSize, columns, rows } = tileset
  const { width, height } = map
  const firstgid = 1
  const wangsets = terrainSets(tileset)
  const recipe = tileset.recipe
  const name = tileset.authored || recipe.rendererRevision === 4 ? 'Imported Terrain'
    : recipe.foreground === 'soil' ? 'Grass and Soil'
    : recipe.foreground === 'stone' ? recipe.rendererRevision === 6 ? 'Grass and Flagstone' : 'Grass and Mossy Stone'
    : 'Grass and Water'
  return {
    'tiled.tmj': jsonFile({
      type: 'map',
      version: '1.10',
      orientation: 'orthogonal',
      renderorder: 'right-down',
      infinite: false,
      width, height,
      tilewidth: tileSize,
      tileheight: tileSize,
      nextlayerid: 2,
      nextobjectid: 1,
      layers: [{
        id: 1, name: 'Terrain', type: 'tilelayer', visible: true, opacity: 1,
        x: 0, y: 0, width, height,
        data: map.cells.map((id) => firstgid + id),
      }],
      tilesets: [{
        firstgid, name, columns, tilecount: columns * rows,
        image: tileset.image, imagewidth: columns * tileSize, imageheight: rows * tileSize,
        tilewidth: tileSize, tileheight: tileSize, margin: 0, spacing: 0,
        ...(wangsets.length ? { wangsets } : {}),
        tiles: tileset.tiles.map(({ id, mask, material }) => ({
          id,
          properties: [
            { name: 'material', type: 'string', value: material },
            ...(mask == null ? [] : [{ name: 'mask', type: 'int', value: mask }]),
            ...(wangsets.length && mask === 0 && material === recipe.foreground
              ? [{ name: 'manualIsolatedStamp', type: 'bool', value: true }] : []),
          ],
        })),
      }],
    }),
  }
}
