import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { unzipSync, zipSync } from "fflate";
import { chromium } from "playwright";
import { studio } from "../sdk.js";
import { decode, get } from "../core/raster.js";
import { digest } from "../core/store.js";
import { testServer } from "./test-server.js";

const args = process.argv.slice(2);
const classicOnly = args.includes("--classic-only");
const output = resolve(
  args.find((arg) => !arg.startsWith("--")) || "output/reusable-roundtrip",
);
const scratch = await mkdtemp(join(tmpdir(), "spriteforge-roundtrip-"));
const database = join(scratch, "roundtrip.sqlite");
const env = { ...process.env, SPRITEFORGE_DB: database };
const app = studio({ database });
const client = new Client({ name: "reusable-roundtrip", version: "1" });
const subjects = ["lantern", "potion", "chest", "gem", "rock", "mushroom"];
const seeds = [12, 48];
const modes = classicOnly ? ["classic"] : ["classic", "item-kit"];
const sizes = [32, 64];
const palette = [
  "#221e32",
  "#44344e",
  "#65546b",
  "#584234",
  "#7c583a",
  "#a9784a",
  "#ce9855",
  "#efbc6a",
  "#ffe0a0",
  "#fff4d8",
  "#16343d",
  "#24545d",
  "#39847c",
  "#6db9a5",
  "#a0d8c1",
  "#e9e3d4",
];
const entries = [];
const invoke = async (tool, args) => (await app.call(tool, args)).result;
const createProject = async (name) =>
  (await invoke("project.create", { name })).id;
const scope =
  (projectId) =>
  (tool, args = {}) =>
    invoke(tool, { projectId, ...args });
const exported = (call, assetId) =>
  call("export.reusable_asset", { assetId }).then(unpack);
const bundle = (files) => Buffer.from(zipSync(files)).toString("base64");
function unpack(result) {
  const zip = Buffer.from(result.data, "base64");
  const parts = unzipSync(zip);
  assert.deepEqual(Object.keys(parts).sort(), ["asset.json", "asset.png"]);
  const png = Buffer.from(parts["asset.png"]);
  const metadata = JSON.parse(Buffer.from(parts["asset.json"]));
  assert.deepEqual(result.metadata ?? metadata, metadata);
  assert.equal(metadata.sha256.png, digest(png));
  assert.equal(metadata.sha256.rgba, digest(decode(png).data));
  return { zip, png, metadata, parts };
}
function samePixels(original, returned) {
  assert.deepEqual(decode(returned.png), decode(original.png));
  assert.deepEqual(returned.metadata.sha256, original.metadata.sha256);
  for (const k of [
    "width",
    "height",
    "pivot",
    "coordinateSpace",
    "collision",
    "name",
    "description",
    "alpha",
    "bounds",
    "margin",
  ])
    assert.deepEqual(returned.metadata[k], original.metadata[k], k);
  assert.deepEqual(
    returned.metadata.palette.colors,
    original.metadata.palette.colors,
  );
}
async function verifyImport(source, target, sourceId, expected, newId) {
  assert.notEqual(newId, sourceId);
  const { asset } = await target("asset.inspect", { assetId: newId });
  assert.equal(asset.source, "Import");
  assert.equal(asset.frames.length, 1);
  assert.equal(asset.layers.length, 1);
  assert.deepEqual(asset.pivot, [
    expected.metadata.pivot[0] / asset.width,
    expected.metadata.pivot[1] / asset.height,
  ]);
  assert.deepEqual(asset.collision, expected.metadata.collision);
  assert.deepEqual(asset.importedContract, expected.metadata);
  const reexport = await exported(target, newId);
  samePixels(expected, reexport);
  assert.equal(reexport.metadata.source, "Import");
  assert.equal(reexport.metadata.recipe, null);
  assert.deepEqual(reexport.metadata.originalProvenance, {
    source: expected.metadata.source,
    sha256: expected.metadata.sha256,
  });
  assert.equal(reexport.metadata.generatorPixelsChanged, null);
  assert.ok(
    reexport.metadata.palette.outsidePalettePixels > 0,
    "target lock records mismatched pixels without recoloring them",
  );
  assert.deepEqual(
    (await exported(source, sourceId)).metadata,
    expected.metadata,
  );
  return reexport;
}
async function record(
  source,
  target,
  id,
  kind,
  mode,
  size,
  seed,
  edited = false,
) {
  const before = await exported(source, id);
  assert.equal(before.metadata.generatorPixelsChanged, edited);
  assert.equal(before.metadata.seed, seed);
  assert.deepEqual(
    [before.metadata.width, before.metadata.height],
    [size, size],
  );
  assert.equal(
    before.metadata.recipe.projection,
    mode === "item-kit" ? mode : undefined,
  );
  assert.equal(Boolean(before.metadata.camera), mode === "item-kit");
  assert.equal(before.metadata.palette.outsidePalettePixels, 0);
  assert.deepEqual(before.metadata.pivot, [size / 2, (size * 25) / 32]);
  const { assetId: imported } = await target("import.reusable_asset", {
    data: before.zip.toString("base64"),
  });
  const after = await verifyImport(source, target, id, before, imported);
  const path = [
    "engine",
    kind + "-" + mode + "-" + seed + "-" + size + (edited ? "-edited" : ""),
  ].join("/");
  await mkdir(join(output, path), { recursive: true });
  for (const [file, data] of Object.entries(after.parts))
    await writeFile(join(output, path, file), data);
  entries.push({
    kind,
    mode,
    size,
    seed,
    edited,
    asset: id,
    imported,
    path,
    rgba: after.metadata.sha256.rgba,
    source: before.metadata.source,
  });
  return { before, id, imported };
}
let browser, server;
try {
  const sourceId = await createProject("Reusable pack source");
  const targetId = await createProject("Reusable pack destination");
  const source = scope(sourceId),
    target = scope(targetId);
  await source("style.update", {
    patch: {
      name: "Source color study",
      renderer: "pixel",
      perspective: "Three-quarter",
      lighting: "Upper left",
      palette,
      locked: true,
    },
  });
  await target("style.update", {
    patch: {
      name: "Destination color study",
      renderer: "cartoon",
      perspective: "Side",
      lighting: "Upper right",
      palette: ["#010101", "#ff00ff"],
      locked: true,
    },
  });
  const originalStyle = (await source("style.get")).style;
  const targetStyle = (await target("style.get")).style;
  let representative;
  for (const kind of subjects)
    for (const mode of modes)
      for (const seed of seeds)
        for (const size of sizes) {
          const name = [kind, mode, seed, size].join(" ");
          const { assetId } = await source("generator.create", {
            kind,
            style: "pixel",
            name,
            width: size,
            height: size,
            resolution: 32,
            revision: 2,
            seed,
            shadow: false,
            ...(mode === "item-kit" ? { projection: "item-kit" } : {}),
          });
          const reference = await exported(source, assetId);
          const collision = {
            x: size / 4,
            y: size / 2,
            width: size / 2,
            height: size / 4,
          };
          await source("asset.update", {
            assetId,
            patch: {
              description: "Source contract: " + name,
              pivot: [0.5, 25 / 32],
              collision,
            },
          });
          const generated = await record(
            source,
            target,
            assetId,
            kind,
            mode,
            size,
            seed,
          );
          if (mode === modes.at(-1) && size === 64 && seed === seeds[0]) {
            const { assetId: fork, asset } = await source("asset.duplicate", {
              assetId,
              name: name + " hand-painted",
            });
            assert.notEqual(fork, assetId);
            const ink = "#fff4d8";
            const composited = decode(reference.png);
            let chosen;
            const b = generated.before.metadata.bounds;
            for (let y = b.y + 2; y < b.y + b.h - 2 && !chosen; y++)
              for (let x = b.x + 2; x < b.x + b.w - 2; x++) {
                const pixel = get(composited, x, y);
                if (
                  pixel[3] === 255 &&
                  pixel.slice(0, 3).join() !== "255,244,216"
                ) {
                  chosen = [x, y];
                  break;
                }
              }
            assert.ok(chosen, "find painted detail for " + name);
            // The editable native source fork retains its recipe; choose a topmost manual cel so the new ink is visible.
            const { layerId } = await source("layer.create", {
              assetId: fork,
              name: "Hand-painted detail",
            });
            await source("draw.set_pixel", {
              assetId: fork,
              layerId,
              x: chosen[0],
              y: chosen[1],
              color: ink,
            });
            const edited = await record(
              source,
              target,
              fork,
              kind,
              mode,
              size,
              seed,
              true,
            );
            assert.equal(edited.before.metadata.source, "Duplicate");
            assert.notEqual(
              edited.before.metadata.sha256.rgba,
              reference.metadata.sha256.rgba,
            );
            assert.deepEqual(
              get(decode(edited.before.png), ...chosen),
              [255, 244, 216, 255],
            );
            assert.deepEqual(
              (await exported(source, assetId)).metadata.sha256,
              reference.metadata.sha256,
            );
            assert.equal(
              (await source("asset.inspect", { assetId })).asset.layers.length,
              asset.layers.length,
            );
            if (kind === "lantern") representative = edited;
          }
        }
  const combinations =
    subjects.length * modes.length * seeds.length * sizes.length;
  assert.equal(entries.length, combinations + subjects.length);
  for (const kind of subjects)
    for (const mode of modes)
      for (const size of sizes) {
        const subset = entries.filter(
          (e) =>
            e.kind === kind && e.mode === mode && e.size === size && !e.edited,
        );
        assert.equal(
          new Set(subset.map((e) => e.rgba)).size,
          seeds.length,
          "seed diversity",
        );
      }
  assert.equal(new Set(entries.map((e) => e.imported)).size, entries.length);

  const { before, id, imported } = representative;
  const input = { data: before.zip.toString("base64") };
  const count = async () => (await target("workspace.inspect")).assets.length;
  const population = await count();
  const invalid = structuredClone(before.metadata);
  invalid.sha256.rgba = "0".repeat(64);
  await assert.rejects(
    target("import.reusable_asset", {
      data: bundle({
        ...before.parts,
        "asset.json": Buffer.from(JSON.stringify(invalid)),
      }),
    }),
    /hash/i,
  );
  await assert.rejects(
    target("import.reusable_asset", {
      data: Buffer.from("not a zip").toString("base64"),
    }),
  );
  assert.equal(await count(), population, "failed imports never create assets");

  const twice = (await target("import.reusable_asset", input)).assetId;
  const repeated = await verifyImport(source, target, id, before, twice);
  assert.notEqual(twice, imported);
  const dup = (
    await target("asset.duplicate", {
      assetId: twice,
      name: "Destination-only edit",
    })
  ).assetId;
  const { asset: duplicate } = await target("asset.inspect", { assetId: dup });
  await target("draw.set_pixel", {
    assetId: dup,
    layerId: duplicate.layers[0].id,
    x: 0,
    y: 0,
    color: "#ff00ff",
  });
  assert.notEqual(
    (await exported(target, dup)).metadata.sha256.rgba,
    repeated.metadata.sha256.rgba,
  );
  assert.deepEqual((await exported(target, twice)).metadata, repeated.metadata);
  assert.deepEqual(
    (await exported(target, imported)).metadata,
    repeated.metadata,
  );
  assert.deepEqual((await exported(source, id)).metadata, before.metadata);

  const cli = (name, args) => {
    const p = spawnSync(process.execPath, ["cli.js", name, "-"], {
      env,
      input: JSON.stringify({ projectId: targetId, ...args }),
      encoding: "utf8",
      timeout: 20_000,
    });
    assert.equal(p.status, 0, p.stderr + p.stdout);
    return JSON.parse(p.stdout).result;
  };
  const viaCli = cli("import.reusable_asset", input).assetId;
  await verifyImport(source, target, id, before, viaCli);
  samePixels(before, unpack(cli("export.reusable_asset", { assetId: viaCli })));

  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ["mcp.js", "--compact"],
      env,
    }),
  );
  const mcp = async (tool, args) => {
    const response = await client.callTool({
      name: "system.invoke",
      arguments: { projectId: targetId, tool, args },
    });
    assert.ok(
      !response.isError && response.structuredContent?.ok,
      JSON.stringify(response.structuredContent),
    );
    return response.structuredContent.result;
  };
  const viaMcp = (await mcp("import.reusable_asset", input)).assetId;
  await verifyImport(source, target, id, before, viaMcp);
  samePixels(
    before,
    unpack(await mcp("export.reusable_asset", { assetId: viaMcp })),
  );
  assert.equal(new Set([twice, imported, dup, viaCli, viaMcp]).size, 5);

  server = await testServer(database);
  browser = await chromium.launch({
    channel: process.env.SPRITEFORGE_BROWSER || undefined,
    executablePath: process.env.SPRITEFORGE_BROWSER_PATH || undefined,
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(18_000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const button = (name, root = page) =>
    root.getByRole("button", { name, exact: true });
  const dialog = page.getByRole("dialog");
  const base = server.url;
  await page.goto(
    base +
      "?project=" +
      encodeURIComponent(sourceId) +
      "&asset=" +
      encodeURIComponent(id),
  );
  await button("Export asset").click();
  await dialog.getByLabel("Format").selectOption("reusable");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button("Download", dialog).click(),
  ]);
  const archived = await readFile(await download.path());
  assert.deepEqual(unzipSync(archived), unzipSync(before.zip));
  await page.goto(
    base +
      "?project=" +
      encodeURIComponent(targetId) +
      "&asset=" +
      encodeURIComponent(twice),
  );
  await page.locator('[data-do="importMenu"]').click();
  await page.getByText("Import reusable asset ZIP", { exact: true }).click();
  await dialog
    .locator("[name=archive]")
    .setInputFiles({
      name: "import-preview.zip",
      mimeType: "application/zip",
      buffer: archived,
    });
  const awaiting = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/call") &&
      r.request().postDataJSON()?.tool === "import.reusable_asset",
  );
  await button("Import asset", dialog).click();
  const response = await (await awaiting).json();
  assert.ok(response.ok, response.error?.message);
  await dialog.waitFor({ state: "hidden" });
  const viaBrowser = response.result.assetId;
  await page.waitForFunction(
    async (expected) => (await import("/app.js")).s.id === expected,
    viaBrowser,
  );
  await verifyImport(source, target, id, before, viaBrowser);
  assert.deepEqual(errors, []);
  await page.screenshot({ path: join(output, "imported-in-studio.png") });
  assert.deepEqual((await source("style.get")).style, originalStyle);
  assert.deepEqual((await target("style.get")).style, targetStyle);
  assert.equal(await count(), population + 5);
  await writeFile(
    join(output, "verified.json"),
    JSON.stringify(
      {
        tests: {
          matrix: combinations,
          paintedForks: subjects.length,
          negativeImports: 2,
          interfaces: ["SDK", "CLI", "MCP stdio", "Chromium Studio"],
        },
        intact: [
          "PNG and RGBA hashes",
          "dimensions",
          "canvas pivot",
          "collision",
          "alpha",
          "bounds",
          "original contract on imported asset",
          "project styles",
        ],
        limits: [
          "single-frame flattened ZIP, not layer or animation transfer",
          "not independent approval of visual quality",
        ],
        entries,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "PASS: " +
      combinations +
      " generated variants and " +
      subjects.length +
      " painted forks, independent duplicate, rejected invalid inputs, styles preserved; confirmed SDK, CLI, MCP and Chromium.",
  );
} finally {
  await client.close();
  await browser?.close();
  await server?.stop();
  app.close();
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
