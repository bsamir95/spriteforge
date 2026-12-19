import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { studio } from "../sdk.js";
import { bitmap, blit, decode, get, hex, region } from "../core/raster.js";
import { digest } from "../core/store.js";

const seed = 222;
const grid = Array.from(
  { length: 12 },
  (_, row) =>
    "0".repeat(5 + (row % 5 === 2 ? 1 : 0)) +
    "1".repeat(12 - (row % 5 === 2 ? 1 : 0)) +
    "0".repeat(7),
);
const options = { seed, grid, preset: "shore", edgeStyle: "rounded" };
const legacy = {
  blob47: [
    "09b26150f0ee143af84544ecb4f29fd032a70caa28a2bb66f0d475b2ded6cb69",
    "c881af4e19663c9fe52b41058e38402e4c2b0a599f5606b59fe10e99edd99c18",
  ],
  edge16: [
    "1b01e7ee0d7ac23a0d0f32c84898e01d91853ec09416cb0246c29f7396babedd",
    "9224ce3c7d308984ed34f9cf582b9ea51f99f1c1bbbcef5f7494f0f953a7c17b",
  ],
};
const colors = [
  "#19384a",
  "#35566b",
  "#588893",
  "#95d8c4",
  "#324937",
  "#527247",
  "#7ea166",
  "#a7bc74",
  "#d3d796",
];
const bytes = (s) => Buffer.from(s, "base64");
const pngs = (r) => [bytes(r.atlasData), bytes(r.data)];
const pack = (r) => unzipSync(bytes(r.data));
const profileOf = async (call) => (await call("style.get")).style;
const scoped =
  (app, projectId) =>
  async (tool, args = {}) =>
    (await app.call(tool, { ...(projectId ? { projectId } : {}), ...args }))
      .result;
function pixelEdges(tile) {
  const key = [];
  for (let p = 0; p < 32; p++)
    for (const [x, y] of [
      [p, 0],
      [p, 31],
      [0, p],
      [31, p],
    ])
      key.push(get(tile, x, y));
  return key;
}
function contract(r) {
  const [atlasBytes, mapBytes] = pngs(r);
  const atlas = decode(atlasBytes),
    map = decode(mapBytes);
  assert.deepEqual(r.tileset.sha256, {
    png: digest(atlasBytes),
    rgba: digest(atlas.data),
  });
  assert.deepEqual(r.map.sha256, {
    png: digest(mapBytes),
    rgba: digest(map.data),
  });
  assert.equal(r.map.atlasSha256, r.tileset.sha256.png);
  return { atlas, map };
}
function tileOf(atlas, meta) {
  assert.ok(meta);
  return region(atlas, meta.col * 32, meta.row * 32, 32, 32);
}
function verifyVariants(before, after) {
  contract(before);
  const natural = contract(after);
  const { tileset, map } = after;
  assert.deepEqual(tileset.lookup, before.tileset.lookup);
  assert.equal(tileset.recipe.rendererRevision, 2);
  assert.equal(
    after.validation.status,
    "Passed",
    JSON.stringify(after.validation),
  );
  assert.deepEqual(after.validation.errors, []);
  assert.equal(after.validation.seams, 0);
  assert.equal(after.validation.variants.seams, 0);
  assert.ok(after.validation.variants.pairsChecked > 0);
  assert.ok(
    after.validation.variants.distinctGrass >= 2 &&
      after.validation.variants.distinctWater >= 2,
  );
  assert.ok(after.validation.pairsChecked >= before.validation.pairsChecked);
  assert.deepEqual(map.grid, grid);
  assert.notDeepEqual(after.map.sha256, before.map.sha256);
  const replay = bitmap(natural.map.w, natural.map.h);
  const byId = new Map(tileset.tiles.map((t) => [t.id, t]));
  const originalById = new Map(before.tileset.tiles.map((t) => [t.id, t]));
  const changedMaterial = { water: 0, grass: 0 };
  assert.equal(
    new Set(tileset.tiles.map((t) => t.col + "," + t.row)).size,
    tileset.tiles.length,
  );
  for (const material of ["grass", "water"]) {
    const variants = tileset.variants[material];
    assert.ok(Array.isArray(variants) && variants.length >= 2);
    assert.ok(variants.every((id) => byId.get(id)?.material === material));
    assert.ok(
      variants.some((id) => !originalById.has(id) && map.cells.includes(id)),
    );
  }
  const decodedTiles = new Map(
    tileset.tiles.map((tile) => [tile.id, tileOf(natural.atlas, tile)]),
  );
  for (const [idx, id] of map.cells.entries()) {
    const position = byId.get(id);
    const old = originalById.get(before.map.cells[idx]);
    assert.equal(position.material, old.material);
    const tile = decodedTiles.get(id);
    const expected = tileOf(natural.atlas, byId.get(old.id));
    assert.deepEqual(
      pixelEdges(tile),
      pixelEdges(expected),
      "natural surface does not alter shared boundary pixels",
    );
    if (!tile.data.equals(expected.data)) changedMaterial[old.material]++;
    blit(
      replay,
      tile,
      (idx % map.width) * 32,
      Math.floor(idx / map.width) * 32,
    );
  }
  assert.ok(
    changedMaterial.grass > 10 && changedMaterial.water > 10,
    JSON.stringify(changedMaterial),
  );
  // Check actual neighbors directly from the exported atlas; Edge16 has no diagonal endpoint bit.
  for (const [i, a] of map.cells.entries()) {
    for (const [enabled, b, horizontal] of [
      [i % map.width < map.width - 1, map.cells[i + 1], true],
      [i + map.width < map.cells.length, map.cells[i + map.width], false],
    ]) {
      if (!enabled) continue;
      const mixed = byId.get(a).material !== byId.get(b).material;
      const skip = mixed && tileset.system === "edge16" ? 1 : 0;
      for (let p = skip; p < 32 - skip; p++) {
        const first = horizontal ? [31, p] : [p, 31];
        const second = horizontal ? [0, p] : [p, 0];
        assert.deepEqual(
          get(decodedTiles.get(a), ...first),
          get(decodedTiles.get(b), ...second),
          "rendered neighboring tile seam at cell " + i + " pixel " + p,
        );
      }
    }
  }
  assert.deepEqual(
    replay,
    natural.map,
    "published cell IDs must reconstruct exactly from exported atlas",
  );
}

test("natural shore is opt-in, deterministic, varies both wide surfaces while retaining the legacy lookup and identical variant borders", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const call = scoped(app);
  const start = await app.call("workspace.inspect");
  for (const system of ["blob47", "edge16"]) {
    const arg = { ...options, system };
    const omitted = await call("tileset.preview", arg);
    const original = await call("tileset.preview", {
      ...arg,
      surface: "original",
    });
    assert.deepEqual(pngs(omitted), pngs(original));
    assert.deepEqual(pngs(original).map(digest), legacy[system]);
    assert.equal(original.tileset.recipe.rendererRevision, 1);
    const natural = await call("tileset.preview", {
      ...arg,
      surface: "natural",
    });
    verifyVariants(original, natural);
    assert.deepEqual(
      await call("tileset.preview", { ...arg, surface: "natural" }),
      natural,
    );
    assert.deepEqual(
      await call("tileset.preview", { recipe: natural.tileset.recipe, grid }),
      natural,
    );
    const zipped = pack(
      await call("tileset.export", { ...arg, surface: "natural" }),
    );
    assert.deepEqual(
      Buffer.from(zipped["atlas.png"]),
      bytes(natural.atlasData),
    );
    assert.deepEqual(Buffer.from(zipped["preview.png"]), bytes(natural.data));
    assert.deepEqual(
      JSON.parse(Buffer.from(zipped["tileset.json"])),
      natural.tileset,
    );
    assert.deepEqual(JSON.parse(Buffer.from(zipped["map.json"])), natural.map);
    t.diagnostic(
      system + " natural atlas SHA-256 " + natural.tileset.sha256.png,
    );
  }
  for (const tool of ["tileset.preview", "tileset.export", "tileset.save"])
    await assert.rejects(
      call(tool, { ...options, surface: "natural", edgeStyle: "classic" }),
      /natural|round/i,
    );
  const after = await app.call("workspace.inspect");
  assert.equal(after.version, start.version);
  assert.deepEqual(after.result, start.result);
});

test("locked natural-shore palette persists through save, painting, ZIP import and another edit", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const original = scoped(app);
  await original("style.update", { patch: { palette: colors, locked: true } });
  const args = {
    ...options,
    system: "blob47",
    preset: "project",
    surface: "natural",
  };
  const first = await original("tileset.preview", args);
  const { atlas, map } = contract(first);
  for (const image of [atlas, map])
    for (let n = 0; n < image.data.length; n += 4)
      if (image.data[n + 3])
        assert.ok(colors.includes(hex(image.data.subarray(n, n + 4))));
  const { assetId } = await original("tileset.save", args);
  const linked = await original("tileset.preview", { assetId });
  assert.deepEqual(pngs(linked), pngs(first));
  assert.deepEqual(linked.map.cells, first.map.cells);

  // One paint point lies by the shoreline and changes compatible cells next to surface variants.
  const changed = grid.slice();
  changed[1] = changed[1].slice(0, 4) + "1" + changed[1].slice(5);
  await original("tilemap.paint", { assetId, terrain: 1, points: [[4, 1]] });
  const painted = await original("tileset.preview", { assetId });
  const fresh = await original("tileset.preview", {
    recipe: first.tileset.recipe,
    grid: changed,
  });
  assert.deepEqual(painted.map.grid, changed);
  assert.deepEqual(painted.map.cells, fresh.map.cells);
  assert.deepEqual(pngs(painted), pngs(fresh));
  assert.notEqual(painted.map.sha256.png, first.map.sha256.png);
  const emitted = await original("tileset.export", { assetId });

  const { id: targetId } = (
    await app.call("project.create", {
      name: "Natural shore import with independent palette",
    })
  ).result;
  const imported = scoped(app, targetId);
  await imported("style.update", {
    patch: { palette: ["#010101", "#ffffff"], locked: true },
  });
  const style = await profileOf(imported);
  const { assetId: destination } = await imported("tileset.import", {
    data: emitted.data,
  });
  const reopened = await imported("tileset.preview", { assetId: destination });
  assert.deepEqual(pngs(reopened), pngs(fresh));
  assert.deepEqual(reopened.tileset.recipe, fresh.tileset.recipe);
  assert.deepEqual(
    pack(await imported("tileset.export", { assetId: destination })),
    pack(emitted),
  );
  await imported("tilemap.paint", {
    assetId: destination,
    terrain: 0,
    points: [[4, 1]],
  });
  const repainted = await imported("tileset.preview", { assetId: destination });
  assert.deepEqual(repainted.map.cells, first.map.cells);
  assert.deepEqual(pngs(repainted), pngs(first));
  assert.deepEqual(await profileOf(imported), style);
});
