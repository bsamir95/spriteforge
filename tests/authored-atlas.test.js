import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { studio } from "../sdk.js";
import { bitmap, blit, decode, get, png, region, set } from "../core/raster.js";
import { digest } from "../core/store.js";

const grid = ["0000000", "0001100", "0011100", "0011100", "0000000"];
const mask = 127; // N/E/S/W + NE/SE/SW; NW absent at x=3,y=2.
const alt = 49;
const customGrass = 50;
const bytes = (s) => Buffer.from(s, "base64");
const pngPair = (result) => [bytes(result.atlasData), bytes(result.data)];
const bundle = (r) => unzipSync(bytes(r.data));
const tileAt = (image, id) =>
  region(image, (id % 8) * 32, Math.floor(id / 8) * 32, 32, 32);
const putTile = (image, id, tile) =>
  blit(image, tile, (id % 8) * 32, Math.floor(id / 8) * 32);
const scoped =
  (app, projectId) =>
  async (tool, args = {}) =>
    (await app.call(tool, { ...(projectId ? { projectId } : {}), ...args }))
      .result;
const hashPair = (r) => pngPair(r).map(digest);
const old = {
  // Same grid + seed, pinned against untouched baseline before adding Authored.
  shore: [
    "383664d96851855ec955b429af424e1592e205d615de9dfbdc57a992883f48e6",
    "8405559a29fbda9c80d5c0bb4cee6531341ed4c7c3e6aec6cb2ba68b491e3aa2",
  ],
  stone: [
    "f22504c250f1e747dafecd5bd9a22f4a0262ea259894842520e91036baa37b83",
    "997e7100dbdc6d8da07542ae954f458fe0c2ba858e01278d7db491497016a8f5",
  ],
};
function stamp(tile, palette) {
  const previous = get(tile, 16, 16);
  const accent = palette.find((color) =>
    color.some((v, i) => v !== previous[i]),
  );
  assert.ok(accent);
  for (const [dx, dy] of [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
    [1, 2],
    [-1, 0],
  ])
    set(tile, 16 + dx, 16 + dy, accent);
  return accent;
}
async function editedAtlas(call) {
  const current = await call("tileset.preview", { materialPair: "grass-stone", seed: 37, grid });
  return call("tileset.preview", {
    recipe: { ...current.tileset.recipe, rendererRevision: 3 }, grid,
  }).then((stone) => {
    const sourceImage = decode(bytes(stone.atlasData));
    const source = bitmap(256, 224);
    for (let id = 0; id < 47; id++)
      putTile(source, id, tileAt(sourceImage, id));
    putTile(source, 48, tileAt(sourceImage, stone.tileset.backgroundTileId));
    const original = stone.tileset.lookup[mask];
    const alternative = tileAt(sourceImage, original);
    const custom = tileAt(sourceImage, stone.tileset.backgroundTileId);
    const palette = stone.tileset.palette.map((hex) => {
      const rgb = Buffer.from(hex.slice(1), "hex");
      return [rgb[0], rgb[1], rgb[2], 255];
    });
    const marker = stamp(alternative, palette);
    // Choose a distinguishable authored grass pixel, avoiding the generated ground color.
    const grassMarker = stamp(custom, palette);
    putTile(source, alt, alternative);
    putTile(source, customGrass, custom);
    return {
      source,
      original,
      marker,
      grassMarker,
      alternative,
      custom,
      stone,
    };
  });
}
function rasterContract(result) {
  const [atlasBytes, mapBytes] = pngPair(result);
  const atlas = decode(atlasBytes),
    view = decode(mapBytes);
  const { tileset, map } = result;
  assert.deepEqual(tileset.sha256, {
    png: digest(atlasBytes),
    rgba: digest(atlas.data),
  });
  assert.deepEqual(map.sha256, {
    png: digest(mapBytes),
    rgba: digest(view.data),
  });
  assert.equal(map.atlasSha256, tileset.sha256.png);
  assert.deepEqual(
    [atlas.w, atlas.h, view.w, view.h],
    [256, 224, map.width * 32, map.height * 32],
  );
  const replay = bitmap(view.w, view.h);
  const byId = new Map(
    tileset.tiles.map(({ id, col, row }) => [
      id,
      region(atlas, col * 32, row * 32, 32, 32),
    ]),
  );
  for (let i = 0; i < map.cells.length; i++)
    blit(
      replay,
      byId.get(map.cells[i]),
      (i % map.width) * 32,
      Math.floor(i / map.width) * 32,
    );
  assert.deepEqual(replay, view);
  for (const [i, id] of map.cells.entries()) {
    for (const [enabled, j, east] of [
      [i % map.width < map.width - 1, i + 1, true],
      [i + map.width < map.cells.length, i + map.width, false],
    ]) {
      if (!enabled) continue;
      for (let offset = 0; offset < 32; offset++)
        assert.deepEqual(
          get(byId.get(id), ...(east ? [31, offset] : [offset, 31])),
          get(byId.get(map.cells[j]), ...(east ? [0, offset] : [offset, 0])),
          "Authored map shared edge",
        );
    }
  }
  return view;
}

test("Authored Atlas resolves an inner corner visibly and rejects invalid input without writing it", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const call = scoped(app);
  const fixture = await editedAtlas(call);
  const originalShore = await call("tileset.preview", { seed: 37, grid });
  assert.deepEqual(hashPair(originalShore), old.shore);
  assert.deepEqual(hashPair(fixture.stone), old.stone);
  const before = await app.call("workspace.inspect");
  const sourceData = png(fixture.source).toString("base64");
  const plain = await call("tileset.preview", {
    grid,
    authored: { png: sourceData },
  });
  const input = {
    grid,
    authored: { png: sourceData, assignments: [{ mask, tileId: alt }] },
  };
  const chosen = await call("tileset.preview", input);
  const { tileset, map, validation } = chosen;
  assert.equal(tileset.recipe.rendererRevision, 4);
  assert.deepEqual(tileset.lookup, plain.tileset.lookup);
  assert.equal(new Set(tileset.lookup).size, 47);
  assert.equal(tileset.lookup[mask], fixture.original);
  assert.equal(map.cells[2 * map.width + 3], fixture.original);
  assert.equal(tileset.authored.assignments.length, 47);
  assert.deepEqual(
    tileset.authored.assignments.find((a) => a.mask === mask),
    { mask, tileId: alt },
  );
  assert.equal(validation.status, "Passed", JSON.stringify(validation));
  assert.equal(validation.seams, 0);
  assert.equal(validation.backgroundSeams, 0);
  assert.equal(validation.repeatSeams, 0);
  assert.ok(validation.pairsChecked > 338);
  assert.deepEqual(bytes(chosen.sourceAtlasData), bytes(sourceData));
  assert.deepEqual(
    get(rasterContract(chosen), 3 * 32 + 16, 2 * 32 + 16),
    fixture.marker,
  );
  assert.notDeepEqual(
    get(rasterContract(plain), 3 * 32 + 16, 2 * 32 + 16),
    fixture.marker,
  );
  assert.notEqual(plain.map.sha256.png, chosen.map.sha256.png);
  // The map's shape and IDs stay identical: only the center tile's paint changed.
  assert.deepEqual(map.cells, plain.map.cells);
  assert.deepEqual(map.grid, grid);
  assert.deepEqual(await call("tileset.preview", input), chosen);
  const out = bundle(await call("tileset.export", input));
  assert.deepEqual(Buffer.from(out["atlas.png"]), bytes(chosen.atlasData));
  assert.deepEqual(Buffer.from(out["preview.png"]), bytes(chosen.data));
  assert.deepEqual(JSON.parse(Buffer.from(out["tileset.json"])), tileset);
  assert.deepEqual(JSON.parse(Buffer.from(out["map.json"])), map);
  const archived = Buffer.from(out["source-atlas.png"]);
  assert.deepEqual(decode(archived), fixture.source);
  assert.deepEqual(tileset.authored.sha256, {
    png: digest(archived),
    rgba: digest(fixture.source.data),
  });
  t.diagnostic("Authored alternate map SHA-256 " + map.sha256.png);

  const badSize = png(bitmap(256, 223)).toString("base64");
  const empty = decode(bytes(sourceData));
  set(empty, 1, 1, [0, 0, 0, 0]);
  const emptyData = png(empty).toString("base64");
  const errors = [
    [{ png: badSize }, /256|224|dimension/i],
    [{ png: emptyData }, /alpha|opaque|empty/i],
    [
      {
        png: sourceData,
        assignments: [
          { mask, tileId: alt },
          { mask, tileId: customGrass },
        ],
      },
      /duplicate/i,
    ],
    [
      { png: sourceData, assignments: [{ mask, tileId: 0 }] },
      /duplicate|conflict/i,
    ],
    [{ png: sourceData, backgroundTileId: 0 }, /duplicate|conflict/i],
    [
      { png: sourceData, assignments: [{ mask: 256, tileId: alt }] },
      /mask|256/i,
    ],
  ];
  for (const [bad, pattern] of errors)
    for (const tool of ["tileset.preview", "tileset.save", "tileset.export"])
      await assert.rejects(call(tool, { grid, authored: bad }), pattern);
  await assert.rejects(
    call("tileset.preview", { ...input, seed: 37 }),
    /choose|authored|setting/i,
  );

  const incompatible = decode(bytes(sourceData));
  const changed = (get(incompatible, 32, 6)[0] + 128) % 256;
  set(incompatible, 32, 6, [changed, 22, 48, 255]);
  const bad = { grid, authored: { png: png(incompatible).toString("base64") } };
  const warning = await call("tileset.preview", bad);
  assert.ok(warning.validation.seams > 0);
  assert.notEqual(warning.validation.status, "Passed");
  for (const tool of ["tileset.save", "tileset.export"])
    await assert.rejects(call(tool, bad), /seam|incompatible|edge/i);
  const after = await app.call("workspace.inspect");
  assert.equal(after.version, before.version);
  assert.deepEqual(after.result, before.result);
});

test("Authored Atlas paint and undo replay the same RGBA with a relocated custom grass tile, even after package import", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const origin = scoped(app);
  const fixture = await editedAtlas(origin);
  const cfg = {
    grid,
    authored: {
      png: png(fixture.source).toString("base64"),
      assignments: [{ mask, tileId: alt }],
      backgroundTileId: customGrass,
    },
  };
  const first = await origin("tileset.preview", cfg);
  const backgroundCenter = get(rasterContract(first), 16, 16);
  assert.deepEqual(backgroundCenter, fixture.grassMarker);
  assert.equal(first.tileset.authored.backgroundTileId, customGrass);
  const { assetId } = await origin("tileset.save", {
    ...cfg,
    name: "Authored corner and custom grass",
  });
  const saved = await origin("tileset.preview", { assetId });
  assert.deepEqual(pngPair(saved), pngPair(first));
  assert.deepEqual(saved.tileset.authored, first.tileset.authored);
  const modified = grid.slice();
  modified[2] = modified[2].slice(0, 2) + "0" + modified[2].slice(3);
  await origin("tilemap.paint", { assetId, terrain: 0, points: [[2, 2]] });
  const painted = await origin("tileset.preview", { assetId });
  const reconstructed = await origin("tileset.preview", {
    ...cfg,
    grid: modified,
  });
  assert.deepEqual(painted.map.grid, modified);
  assert.deepEqual(painted.map.cells, reconstructed.map.cells);
  assert.deepEqual(pngPair(painted), pngPair(reconstructed));
  assert.deepEqual(
    get(rasterContract(painted), 2 * 32 + 16, 2 * 32 + 16),
    backgroundCenter,
  );
  const far = { x: 6 * 32, y: 4 * 32 };
  assert.deepEqual(
    region(decode(bytes(first.data)), far.x, far.y, 32, 32),
    region(decode(bytes(painted.data)), far.x, far.y, 32, 32),
  );
  await origin("history.undo");
  assert.deepEqual(
    pngPair(await origin("tileset.preview", { assetId })),
    pngPair(first),
  );

  const exported = await origin("tileset.export", { assetId });
  const {
    result: { id },
  } = await app.call("project.create", { name: "Authored destination" });
  const target = scoped(app, id);
  const { style } = await target("style.update", {
    patch: { palette: ["#000000", "#ff00ff"], locked: true },
  });
  const { assetId: imported } = await target("tileset.import", {
    data: exported.data,
  });
  assert.deepEqual(
    bundle(await target("tileset.export", { assetId: imported })),
    bundle(exported),
  );
  await target("tilemap.paint", {
    assetId: imported,
    terrain: 0,
    points: [[2, 2]],
  });
  const importedEdited = await target("tileset.preview", { assetId: imported });
  assert.deepEqual(pngPair(importedEdited), pngPair(reconstructed));
  assert.deepEqual((await target("style.get")).style, style);
  await target("history.undo");
  assert.deepEqual(
    pngPair(await target("tileset.preview", { assetId: imported })),
    pngPair(first),
  );
});
