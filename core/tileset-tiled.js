import { jsonFile } from './pack.js'

// Native Tiled JSON map and inline image tileset:
// https://doc.mapeditor.org/en/stable/reference/json-map-format/
// A canonical local ID maps to GID firstgid + ID, with no flip flags:
// https://doc.mapeditor.org/en/stable/reference/global-tile-ids/
export function tilesetTiledFiles(tileset, map) {
  const { tileSize, columns, rows } = tileset
  const { width, height } = map
  const firstgid = 1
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
        firstgid, name: tileset.authored ? 'Imported Terrain' : tileset.recipe.foreground === 'stone' ? 'Grass and Mossy Stone' : 'Grass and Water', columns, tilecount: columns * rows,
        image: tileset.image, imagewidth: columns * tileSize, imageheight: rows * tileSize,
        tilewidth: tileSize, tileheight: tileSize, margin: 0, spacing: 0,
        tiles: tileset.tiles.map(({ id, mask, material }) => ({
          id,
          properties: [
            { name: 'material', type: 'string', value: material },
            ...(mask == null ? [] : [{ name: 'mask', type: 'int', value: mask }]),
          ],
        })),
      }],
    }),
  }
}
