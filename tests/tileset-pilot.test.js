import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { unzipSync, zipSync } from "fflate";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { studio } from "../sdk.js";
import { bitmap, blit, decode, get, hex, png, region } from "../core/raster.js";
import { tiles, renderMap } from "../core/terrain.js";
import { digest } from "../core/store.js";
import { testServer } from "../scripts/test-server.js";

const palette = [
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
const seed = 222;
const grid = ["0000000", "0111000", "0111100", "0101100", "0011100", "0000000"];
const oldAtlas = {
  blob47: "b059f6437a9df62cd304c9ceca8c7fd54f24e7183817b6b9e110e2a1df9abd53",
  edge16: "e6dd1b36dad41fefc9e0a474dcd4d55a3a4ac228e625948e45470a2f5455ed2a",
};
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
function rawMask(x, y) {
  return neighbors.reduce(
    (mask, [dx, dy], k) =>
      grid[y + dy]?.[x + dx] === "1" ? mask | (1 << k) : mask,
    0,
  );
}
function legal(raw, system) {
  let mask = raw & 15;
  if (system === "edge16") return mask;
  const diagonals = [
    [3, 16],
    [6, 32],
    [12, 64],
    [9, 128],
  ];
  for (const [owners, flag] of diagonals)
    if ((raw & owners) === owners && raw & flag) mask |= flag;
  return mask;
}
function decodePackage(result) {
  const entries = unzipSync(Buffer.from(result.data, "base64"));
  for (const file of ["atlas.png", "preview.png", "tileset.json", "map.json"])
    assert.ok(entries[file], "ZIP has " + file);
  return {
    atlas: Buffer.from(entries["atlas.png"]),
    preview: Buffer.from(entries["preview.png"]),
    tileset: JSON.parse(Buffer.from(entries["tileset.json"])),
    map: JSON.parse(Buffer.from(entries["map.json"])),
  };
}
function unpack(result) {
  return {
    atlas: Buffer.from(result.atlasData, "base64"),
    preview: Buffer.from(result.data, "base64"),
    tileset: result.tileset,
    map: result.map,
    validation: result.validation,
  };
}
function noMutation(after, initial) {
  assert.equal(after.version, initial.version);
  assert.deepEqual(after.result, initial.result);
}
function verifyPixels(result, style, system) {
  const { atlas, preview, tileset, map, validation } = unpack(result);
  const limit = system === "blob47" ? 47 : 16;
  assert.deepEqual(
    [
      tileset.schemaVersion,
      tileset.tileSize,
      map.schemaVersion,
      map.tileSize,
      map.width,
      map.height,
    ],
    [1, 32, 1, 32, 7, 6],
  );
  assert.equal(tileset.lookup.length, 256);
  assert.deepEqual(map.grid, grid);
  assert.equal(map.cells.length, 42);
  const water = tileset.tiles.find((tile) => tile.material === "water");
  assert.equal(water.id, system === "blob47" ? 48 : 16);
  assert.equal(water.id, water.row * tileset.columns + water.col);
  assert.equal(new Set(tileset.lookup).size, limit);
  assert.equal(validation.unique, limit);
  assert.equal(validation.status, "Passed");
  assert.equal(validation.seams, 0);
  assert.equal(validation.pairsChecked, system === "blob47" ? 338 : 128);
  assert.deepEqual(validation.errors, []);
  const sheet = decode(atlas),
    actual = decode(preview);
  assert.equal(sheet.w, tileset.columns * 32);
  assert.equal(sheet.h, tileset.rows * 32);
  assert.deepEqual([actual.w, actual.h], [224, 192]);
  for (let raw = 0; raw < 256; raw++) {
    const item = tileset.tiles.find(({ id }) => id === tileset.lookup[raw]);
    assert.equal(item.mask, legal(raw, system), "lookup mask " + raw);
    if (system === "edge16") assert.equal(tileset.lookup[raw], raw & 15);
  }
  const painted = bitmap(actual.w, actual.h);
  for (let row = 0; row < map.height; row++)
    for (let col = 0; col < map.width; col++) {
      const id = map.cells[row * map.width + col];
      const item = tileset.tiles.find((tile) => tile.id === id);
      assert.ok(item, "map ID references valid terrain tile");
      assert.equal(item.material, grid[row][col] === "1" ? "grass" : "water");
      if (item.material === "grass")
        assert.equal(id, tileset.lookup[rawMask(col, row)]);
      const cell = region(sheet, item.col * 32, item.row * 32, 32, 32);
      assert.equal(get(cell, 16, 16)[3], 255);
      blit(painted, cell, col * 32, row * 32);
    }
  assert.deepEqual(
    painted,
    actual,
    "tile-coordinate reconstruction matches public preview",
  );
  assert.equal(
    new Set(tileset.tiles.map(({ col, row }) => col + "," + row)).size,
    tileset.tiles.length,
  );
  assert.deepEqual(
    new Set(tileset.tiles.map(({ material }) => material)),
    new Set(["grass", "water"]),
  );
  for (let y = 0; y < sheet.h; y++)
    for (let x = 0; x < sheet.w; x++) {
      const c = get(sheet, x, y);
      assert.ok(
        !c[3] || (c[3] === 255 && palette.includes(hex(c))),
        "atlas visible pixels stay in locked palette",
      );
    }

  const legacy = tiles(
    {
      system,
      tileSize: 32,
      seed,
      edgeStyle: "rounded",
      foreground: "grass",
      background: "water",
    },
    style,
  );
  assert.equal(
    digest(png(legacy.image)),
    oldAtlas[system],
    "original renderer fixture did not regress",
  );
  for (const raw of new Set(tileset.lookup)) {
    const original = region(
      legacy.image,
      (raw % legacy.info.columns) * 32,
      Math.floor(raw / legacy.info.columns) * 32,
      32,
      32,
    );
    const { col, row } = tileset.tiles.find(({ id }) => id === raw);
    assert.deepEqual(region(sheet, col * 32, row * 32, 32, 32), original);
  }
  assert.deepEqual(
    actual,
    renderMap(grid, legacy.image, legacy.info, style),
    "pilot map matches previous renderer pixel for pixel",
  );
  const hash = digest(atlas),
    previewHash = digest(preview);
  assert.deepEqual(tileset.sha256, { png: hash, rgba: digest(sheet.data) });
  assert.deepEqual(map.sha256, { png: previewHash, rgba: digest(actual.data) });
  assert.equal(map.atlasSha256, hash);
  return { hash, previewHash };
}

test("Tileset Creator has canonical 47/16 layouts, exact map replay and reproducible read-only preview/export", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const call = (tool, args = {}) => app.call(tool, args);
  await call("style.update", { patch: { locked: true, palette } });
  const start = await call("workspace.inspect");
  const validated = [];
  for (const system of ["blob47", "edge16"]) {
    const params = {
      system,
      seed,
      edgeStyle: "rounded",
      preset: "project",
      grid,
    };
    const { result } = await call("tileset.preview", params);
    const first = unpack(result);
    const hashes = verifyPixels(result, start.result.style, system);
    assert.deepEqual(
      unpack((await call("tileset.preview", params)).result),
      first,
    );
    const exported = decodePackage(
      (await call("tileset.export", params)).result,
    );
    const { validation, ...portable } = first;
    assert.deepEqual(exported, portable);
    const { result: otherSeed } = await call("tileset.preview", {
      ...params,
      seed: seed + 1,
    });
    assert.notEqual(
      digest(Buffer.from(otherSeed.atlasData, "base64")),
      hashes.hash,
    );
    validated.push({ system, ...hashes });
  }
  assert.notEqual(validated[0].hash, validated[1].hash);
  noMutation(await call("workspace.inspect"), start);
  t.diagnostic(JSON.stringify({ seed, palette, validated }));
});

test("Tileset Creator rejects invalid grids and incompatible asset exports without project mutations", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const call = (tool, args = {}) => app.call(tool, args);
  const {
    result: { assetId: plain },
  } = await call("asset.create", {
    name: "Not an autotile atlas",
    width: 32,
    height: 32,
  });
  const opts = {
    system: "blob47",
    seed,
    edgeStyle: "rounded",
    preset: "project",
    grid,
  };
  const legacySource = await call("autotile.build", {
    system: "blob47",
    tileSize: 32,
    seed,
    edgeStyle: "rounded",
  });
  const legacyMap = await call("tilemap.create", {
    assetId: legacySource.result.assetId,
    grid,
  });
  const fromLinked = await call("tileset.preview", {
    assetId: legacyMap.result.assetId,
  });
  const linked = unpack(fromLinked.result);
  const generated = unpack((await call("tileset.preview", opts)).result);
  assert.deepEqual(linked.atlas, generated.atlas);
  assert.deepEqual(linked.preview, generated.preview);
  assert.deepEqual(linked.map.cells, generated.map.cells);
  const smallSource = await call("autotile.build", {
    system: "blob47",
    tileSize: 16,
    seed,
  });
  const smallMap = await call("tilemap.create", {
    assetId: smallSource.result.assetId,
    grid,
  });
  const start = await call("workspace.inspect");
  for (const tool of ["tileset.preview", "tileset.export"]) {
    await assert.rejects(
      call(tool, { ...opts, grid: ["1", "00"] }),
      /row|width|grid/i,
    );
    await assert.rejects(
      call(tool, { ...opts, grid: ["012"] }),
      /grid|row|zero/i,
    );
    await assert.rejects(
      call(tool, { assetId: plain }),
      /atlas|autotile|tile|map/i,
    );
    await assert.rejects(
      call(tool, { assetId: smallMap.result.assetId }),
      /32|tile/i,
    );
  }
  noMutation(await call("workspace.inspect"), start);
});

test("Tileset package imports two linked assets atomically and refuses an altered cell", async (t) => {
  const source = studio({ database: ":memory:" });
  const target = studio({ database: ":memory:" });
  t.after(() => {
    source.close();
    target.close();
  });
  const params = { system: "blob47", seed, edgeStyle: "classic", grid };
  const { result: archive } = await source.call("tileset.export", params);
  const start = await target.call("workspace.inspect");
  const history = (await target.call("history.list")).result;
  const files = unzipSync(Buffer.from(archive.data, "base64"));
  const map = JSON.parse(Buffer.from(files["map.json"]));
  map.cells[0] = 1;
  const tampered = Buffer.from(
    zipSync({ ...files, "map.json": Buffer.from(JSON.stringify(map)) }),
  ).toString("base64");
  await assert.rejects(
    target.call("tileset.import", { data: tampered }),
    /metadata|pixels|IDs|match/i,
  );
  noMutation(await target.call("workspace.inspect"), start);
  assert.deepEqual((await target.call("history.list")).result, history);

  const { result: restored } = await target.call("tileset.import", {
    data: archive.data,
  });
  const after = await target.call("workspace.inspect");
  assert.equal(after.result.assets.length, start.result.assets.length + 2);
  assert.deepEqual(after.result.style, start.result.style);
  assert.notEqual(restored.assetId, restored.atlasId);
  const replay = (
    await target.call("tileset.export", { assetId: restored.assetId })
  ).result;
  assert.deepEqual(decodePackage(replay), decodePackage(archive));
  await target.call("history.undo");
  const undone = await target.call("workspace.inspect");
  assert.equal(undone.result.head, start.result.head);
  assert.deepEqual(undone.result.assets, start.result.assets);
});

test(
  "Tileset Creator SDK, CLI, REST and MCP previews/exports agree",
  { skip: process.env.SPRITEFORGE_TILESET_ROUTE_CHECK !== "1" },
  async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "spriteforge-tileset-test-"));
    const database = join(dir, "tileset.sqlite");
    const env = { ...process.env, SPRITEFORGE_DB: database };
    const app = studio({ database });
    const mcp = new Client({ name: "tileset-pilot-check", version: "1" });
    let server;
    t.after(async () => {
      await mcp.close();
      await server?.stop();
      app.close();
      await rm(dir, { recursive: true, force: true, maxRetries: 5 });
    });
    const {
      result: { id: projectId },
    } = await app.call("project.create", { name: "Tileset parity" });
    await app.call("style.update", {
      projectId,
      patch: { locked: true, palette },
    });
    const paramsList = [
      { system: "blob47", seed, edgeStyle: "rounded", preset: "project", grid },
      { system: "blob47", seed, edgeStyle: "rounded", preset: "shore", surface: "sandy", grid },
      { system: "blob47", seed, edgeStyle: "rounded", preset: "shore", materialPair: "grass-soil-organic", grid },
    ];
    const before = await app.call("workspace.inspect", { projectId });
    server = await testServer(database);
    await mcp.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["mcp.js", "--compact"],
        env,
      }),
    );
    for (const params of paramsList) for (const tool of ["tileset.preview", "tileset.export"]) {
      const sdk = (await app.call(tool, { ...params, projectId })).result;
      const cli = spawnSync(process.execPath, ["cli.js", tool, "-"], {
        env,
        input: JSON.stringify({ ...params, projectId }),
        encoding: "utf8",
        timeout: 20_000,
        maxBuffer: 4 * 1024 * 1024,
      });
      assert.equal(cli.status, 0, cli.stderr + cli.stdout);
      // Each REST parity check is independent. The synchronous CLI subprocess
      // can block this test's event loop beyond the HTTP server's keep-alive
      // timeout, so do not reuse a socket whose close event may still be queued.
      const res = await fetch(server.url + "/api/call", {
        method: "POST",
        headers: { "content-type": "application/json", connection: "close" },
        body: JSON.stringify({ tool, args: { ...params, projectId } }),
      });
      assert.ok(res.ok, await res.clone().text());
      const out = await mcp.callTool({
        name: "system.invoke",
        arguments: { projectId, tool, args: params },
      });
      assert.ok(
        !out.isError && out.structuredContent?.ok,
        JSON.stringify(out.structuredContent?.error),
      );
      const fromMcp = { ...out.structuredContent.result };
      if (tool === "tileset.preview")
        fromMcp.data = out.content.find((item) => item.type === "image")?.data;
      for (const x of [
        JSON.parse(cli.stdout).result,
        (await res.json()).result,
        fromMcp,
      ]) {
        if (tool === "tileset.preview")
          assert.deepEqual(unpack(x), unpack(sdk));
        else
          assert.deepEqual(
            unzipSync(Buffer.from(x.data, "base64")),
            unzipSync(Buffer.from(sdk.data, "base64")),
          );
      }
    }
    noMutation(await app.call("workspace.inspect", { projectId }), before);
  },
);
