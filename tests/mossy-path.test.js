import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { studio } from "../sdk.js";
import { bitmap, blit, decode, get, region } from "../core/raster.js";
import { digest } from "../core/store.js";

const grid = [
  "000000000000000000",
  "000111111110000000",
  "000111111111100000",
  "001111011111110000",
  "001111111111111000",
  "000111111111111000",
  "000000111111111000",
  "000000111011111000",
  "000000011000000000",
  "000000000000000000",
];
const oldAtlas =
  "3b3c37a7adcb26c96731305ca5b422487e67108d8e9499cb8d9a476bc132bb7e";
const oldMap =
  "8ee904bbe8ae3b2cca7ceea92303bb4a6d77e094b134e58e39fc404bba4ded3b";
const base = { seed: 163, system: "blob47", edgeStyle: "rounded", grid };
const stone = { ...base, materialPair: "grass-stone" };
const neighbors = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
];
const rawAt = (x, y) =>
  neighbors.reduce(
    (mask, [dx, dy], i) =>
      grid[y + dy]?.[x + dx] === "1" ? mask | (1 << i) : mask,
    0,
  );
function canonical(raw) {
  let low = raw & 15;
  for (const [sides, diagonal] of [
    [3, 16],
    [6, 32],
    [12, 64],
    [9, 128],
  ])
    if ((raw & sides) === sides) low |= raw & diagonal;
  return low;
}
const scoped =
  (app, projectId) =>
  async (tool, args = {}) =>
    (await app.call(tool, { ...(projectId ? { projectId } : {}), ...args }))
      .result;
const bytes = (s) => Buffer.from(s, "base64");
const images = (result) => [bytes(result.atlasData), bytes(result.data)];
const entries = (result) => unzipSync(bytes(result.data));
function board(result) {
  const [atlasBytes, previewBytes] = images(result);
  const atlas = decode(atlasBytes),
    map = decode(previewBytes);
  const { tileset, map: metadata } = result;
  assert.deepEqual(tileset.sha256, {
    png: digest(atlasBytes),
    rgba: digest(atlas.data),
  });
  assert.deepEqual(metadata.sha256, {
    png: digest(previewBytes),
    rgba: digest(map.data),
  });
  assert.equal(metadata.atlasSha256, tileset.sha256.png);
  assert.deepEqual(
    [atlas.w, atlas.h],
    [tileset.columns * 32, tileset.rows * 32],
  );
  assert.deepEqual([map.w, map.h], [metadata.width * 32, metadata.height * 32]);
  return { atlas, map };
}

test("Mossy Stone Path retains blob47 topology, produces exact live brush tile borders, and leaves Grass + Water unchanged", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const call = scoped(app);
  const before = await app.call("workspace.inspect");
  const original = await call("tileset.preview", { ...base, preset: "shore" });
  board(original);
  assert.deepEqual(images(original).map(digest), [oldAtlas, oldMap]);
  assert.equal(original.tileset.recipe.rendererRevision, 1);
  assert.equal(original.tileset.waterTileId, 48);
  const result = await call("tileset.preview", stone);
  const { tileset, map, validation } = result;
  assert.equal(tileset.recipe.rendererRevision, 5);
  assert.equal(tileset.recipe.foreground, "stone");
  assert.equal(tileset.recipe.background, "grass");
  assert.equal(tileset.backgroundTileId, 48);
  assert.equal(tileset.waterTileId, undefined);
  assert.equal(tileset.lookup.length, 256);
  assert.deepEqual(tileset.lookup, original.tileset.lookup);
  assert.equal(new Set(tileset.lookup).size, 47);
  assert.equal(validation.status, "Passed", JSON.stringify(validation));
  assert.equal(validation.pairsChecked, 338);
  assert.equal(validation.seams, 0);
  assert.equal(validation.variants.seams, 0);
  assert.ok(validation.variants.pairsChecked > 338);
  assert.deepEqual(map.grid, grid);
  assert.equal(Object.keys(tileset.transitionVariants).length, 4);
  const usedStraightMasks = new Set();
  for (const [key, ids] of Object.entries(tileset.transitionVariants)) {
    assert.equal(ids[0], Number(key));
    assert.equal(ids.length, 3);
    assert.equal(validation.variants.distinctTransitions[key], 3);
    const mask = tileset.tiles[ids[0]].mask;
    assert.ok([55, 110, 155, 205].includes(mask));
    assert.ok(ids.every((id) => tileset.tiles.find((tile) => tile.id === id)?.mask === mask));
    ids.filter((id) => map.cells.includes(id)).forEach((id) => usedStraightMasks.add(id));
  }
  assert.ok(usedStraightMasks.size > 4, 'map actually uses alternate straight tiles');
  assert.deepEqual([map.width, map.height], [18, 10]);
  assert.equal(map.cells.length, 180);
  const decoded = board(result);
  const cells = new Map(tileset.tiles.map((tile) => [tile.id, tile]));
  assert.equal(cells.size, tileset.tiles.length);
  assert.equal(
    new Set(tileset.tiles.map((tile) => tile.col + "," + tile.row)).size,
    cells.size,
  );
  for (let raw = 0; raw < 256; raw++)
    assert.equal(cells.get(tileset.lookup[raw]).mask, canonical(raw));
  const cropped = new Map(
    tileset.tiles.map(({ id, col, row }) => [
      id,
      region(decoded.atlas, col * 32, row * 32, 32, 32),
    ]),
  );
  for (const material of ["grass", "stone"]) {
    const ids = tileset.variants[material];
    assert.ok(ids.length >= 2);
    assert.ok(ids.every((id) => cells.get(id)?.material === material));
    assert.ok(ids.filter((id) => map.cells.includes(id)).length >= 2);
    assert.ok(new Set(ids.map((id) => digest(cropped.get(id).data))).size >= 2);
  }

  const replay = bitmap(decoded.map.w, decoded.map.h);
  for (const [i, id] of map.cells.entries()) {
    const x = i % map.width,
      y = Math.floor(i / map.width);
    const material = grid[y][x] === "1" ? "stone" : "grass";
    assert.equal(cells.get(id)?.material, material);
    if (material === "stone") {
      const baseId = tileset.lookup[rawAt(x, y)];
      assert.ok(
        id === baseId || tileset.transitionVariants[baseId]?.includes(id) ||
          (baseId === tileset.lookup[255] &&
            tileset.variants.stone.includes(id)),
      );
    } else
      assert.ok(
        tileset.variants.grass.includes(id) || id === tileset.backgroundTileId,
      );
    const tile = cropped.get(id);
    blit(replay, tile, x * 32, y * 32);
    for (const [hasNeighbor, j, east] of [
      [x < map.width - 1, i + 1, true],
      [y < map.height - 1, i + map.width, false],
    ]) {
      if (!hasNeighbor) continue;
      const adjacent = cropped.get(map.cells[j]);
      for (let p = 0; p < 32; p++)
        assert.deepEqual(
          get(tile, ...(east ? [31, p] : [p, 31])),
          get(adjacent, ...(east ? [0, p] : [p, 0])),
          "published seam at cell " + i + " offset " + p,
        );
    }
  }
  assert.deepEqual(replay, decoded.map);
  assert.notEqual(result.map.sha256.rgba, original.map.sha256.rgba);
  assert.deepEqual(await call("tileset.preview", stone), result);
  assert.deepEqual(
    await call("tileset.preview", { ...stone, surface: "natural" }),
    result,
  );
  assert.deepEqual(
    await call("tileset.preview", { recipe: tileset.recipe, grid }),
    result,
  );
  const zipped = entries(await call("tileset.export", stone));
  assert.deepEqual(Buffer.from(zipped["atlas.png"]), bytes(result.atlasData));
  assert.deepEqual(Buffer.from(zipped["preview.png"]), bytes(result.data));
  assert.deepEqual(JSON.parse(Buffer.from(zipped["tileset.json"])), tileset);
  assert.deepEqual(JSON.parse(Buffer.from(zipped["map.json"])), map);
  assert.notEqual(
    (await call("tileset.preview", { ...stone, seed: 164 })).tileset.sha256.png,
    tileset.sha256.png,
  );
  for (const bad of [{ system: "edge16" }, { edgeStyle: "classic" }])
    for (const tool of ["tileset.preview", "tileset.export", "tileset.save"])
      await assert.rejects(call(tool, { ...stone, ...bad }), /47|round|stone/i);
  const after = await app.call("workspace.inspect");
  assert.equal(after.version, before.version);
  assert.deepEqual(after.result, before.result);
  t.diagnostic(
    "seed " +
      stone.seed +
      " mossy atlas and preview SHA256 " +
      [tileset.sha256.png, map.sha256.png].join(" / "),
  );
});

test("saving, brushing, import and re-brushing retain Mossy Stone Path, with exact PNG and untouched destination palette", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const origin = scoped(app);
  const first = await origin("tileset.preview", stone);
  const { assetId } = await origin("tileset.save", {
    ...stone,
    name: "Mossy training path",
  });
  const saved = await origin("tileset.preview", { assetId });
  assert.deepEqual(images(saved), images(first));
  const patched = grid.slice();
  patched[3] = patched[3].slice(0, 6) + "1" + patched[3].slice(7);
  await origin("tilemap.paint", { assetId, terrain: 1, points: [[6, 3]] });
  const edited = await origin("tileset.preview", { assetId });
  const rebuilt = await origin("tileset.preview", {
    recipe: first.tileset.recipe,
    grid: patched,
  });
  assert.deepEqual(edited.map.grid, patched);
  assert.deepEqual(edited.map.cells, rebuilt.map.cells);
  assert.deepEqual(images(edited), images(rebuilt));
  assert.notEqual(edited.map.sha256.png, first.map.sha256.png);

  const {
    result: { id: targetId },
  } = await app.call("project.create", {
    name: "Independent palette destination",
  });
  const target = scoped(app, targetId);
  const { style } = await target("style.update", {
    patch: { locked: true, palette: ["#000000", "#ff00ff"] },
  });
  const archive = await origin("tileset.export", { assetId });
  const { assetId: imported } = await target("tileset.import", {
    data: archive.data,
  });
  assert.deepEqual(
    entries(await target("tileset.export", { assetId: imported })),
    entries(archive),
  );
  await target("tilemap.paint", {
    assetId: imported,
    terrain: 0,
    points: [[6, 3]],
  });
  const reverted = await target("tileset.preview", { assetId: imported });
  assert.deepEqual(reverted.map.cells, first.map.cells);
  assert.deepEqual(images(reverted), images(first));
  assert.deepEqual((await target("style.get")).style, style);
});
