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
const classic = args.includes("--classic-only");
const output = resolve(
  args.find((arg) => !arg.startsWith("--")) || "output/reusable-pack",
);
const scratch = await mkdtemp(join(tmpdir(), "spriteforge-pack-"));
const database = join(scratch, "pack.sqlite");
const env = { ...process.env, SPRITEFORGE_DB: database };
const app = studio({ database });
const mcpClient = new Client({ name: "reusable-pack-check", version: "1" });
const subjects = ["lantern", "potion", "chest", "gem", "rock", "mushroom"];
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
const invoke = async (tool, options) => (await app.call(tool, options)).result;
const createProject = async (name) =>
  (await invoke("project.create", { name })).id;
const scope =
  (projectId) =>
  (tool, options = {}) =>
    invoke(tool, { projectId, ...options });
const pack = (result) => unzipSync(Buffer.from(result.data, "base64"));
const json = (bytes) => JSON.parse(Buffer.from(bytes));
const encoded = (parts) => Buffer.from(zipSync(parts)).toString("base64");
function corruptLast(files, manifest) {
  const last = manifest.assets.at(-1).metadata;
  const changed = json(files[last]);
  changed.sha256.rgba = "0".repeat(64);
  return encoded({ ...files, [last]: Buffer.from(JSON.stringify(changed)) });
}
const single = async (call, id) => {
  const parts = pack(await call("export.reusable_asset", { assetId: id }));
  const metadata = json(parts["asset.json"]);
  const png = Buffer.from(parts["asset.png"]);
  assert.equal(metadata.sha256.png, digest(png));
  assert.equal(metadata.sha256.rgba, digest(decode(png).data));
  return { metadata, png };
};
function checkSingle(before, after) {
  assert.deepEqual(before.png, after.png);
  for (const key of [
    "name",
    "description",
    "width",
    "height",
    "pivot",
    "coordinateSpace",
    "collision",
    "sha256",
    "bounds",
    "alpha",
  ])
    assert.deepEqual(after.metadata[key], before.metadata[key], key);
  assert.equal(after.metadata.source, "Import");
  assert.deepEqual(after.metadata.originalProvenance, {
    source: before.metadata.source,
    sha256: before.metadata.sha256,
  });
}
async function state(call) {
  const { projects, ...workspace } = await call("workspace.inspect");
  return { workspace, history: await call("history.list", { limit: 200 }) };
}
const baseView = (workspace) => ({
  style: workspace.style,
  categories: workspace.categories,
  assets: workspace.assets,
});
const verify = async (fixture, destination, response) => {
  const { assetIds, count } = response;
  assert.equal(count, fixture.length);
  assert.equal(assetIds.length, count);
  assert.equal(new Set(assetIds).size, count);
  for (const [i, id] of assetIds.entries()) {
    const { asset } = await destination("asset.inspect", { assetId: id });
    assert.notEqual(id, fixture[i].id);
    assert.equal(asset.layers.length, 1);
    assert.equal(asset.frames.length, 1);
    assert.deepEqual(asset.importedContract, fixture[i].expected.metadata);
    checkSingle(fixture[i].expected, await single(destination, id));
  }
  return assetIds;
};
let browser, server;
try {
  await mkdir(output, { recursive: true });
  const [sourceProject, targetProject] = await Promise.all([
    createProject("Pack source workshop"),
    createProject("Pack destination workshop"),
  ]);
  const source = scope(sourceProject),
    target = scope(targetProject);
  await source("style.update", {
    patch: {
      name: "Source swatches",
      renderer: "pixel",
      perspective: "Three-quarter",
      palette,
      locked: true,
    },
  });
  await target("style.update", {
    patch: {
      name: "Destination swatches",
      renderer: "cartoon",
      perspective: "Side",
      palette: ["#010101", "#ff00ff"],
      locked: true,
    },
  });
  const guard = await target("asset.create", {
    name: "Lantern pack #1",
    width: 16,
    height: 16,
  });
  await target("draw.set_pixel", {
    assetId: guard.assetId,
    x: 7,
    y: 7,
    color: "#ff00ff",
  });
  const untouchedGuard = await single(target, guard.assetId);

  const fixture = [];
  for (const [i, kind] of subjects.entries()) {
    const width = i % 2 ? 64 : 32;
    const name = kind[0].toUpperCase() + kind.slice(1) + " pack #" + (i + 1);
    const kit = !classic && i % 2 === 0;
    const { assetId: id } = await source("generator.create", {
      kind,
      name,
      width,
      height: width,
      seed: 37 + i * 23,
      style: "pixel",
      resolution: 32,
      shadow: false,
      ...(kit ? { projection: "item-kit" } : {}),
    });
    await source("asset.update", {
      assetId: id,
      patch: {
        description: "Pack member " + (i + 1),
        pivot: [0.5, 0.75],
        collision: {
          x: width / 4,
          y: width / 2,
          width: width / 2,
          height: width / 4,
        },
      },
    });
    const manual = i === subjects.length - 1;
    const unpainted = manual ? await single(source, id) : null;
    let paintPoint;
    if (manual) {
      const image = decode(unpainted.png);
      const { x, y, w, h } = unpainted.metadata.bounds;
      // Find a warm, opaque interior point on the upper cap, not on its outline.
      for (
        let row = y + 2;
        row < y + Math.floor(h * 0.44) && !paintPoint;
        row++
      )
        for (let col = x + 2; col < x + w - 2; col++) {
          const [red, green, blue, alpha] = get(image, col, row);
          if (
            alpha === 255 &&
            red > 105 &&
            red > green + 18 &&
            green > blue &&
            [
              [0, 1],
              [1, 0],
              [0, -1],
              [-1, 0],
            ].every(([dx, dy]) => get(image, col + dx, row + dy)[3] === 255)
          ) {
            paintPoint = [col, row];
            break;
          }
        }
      assert.ok(paintPoint, "Choose a contrasting opaque mushroom cap pixel");
      const { layerId } = await source("layer.create", {
        assetId: id,
        name: "Hand paint",
      });
      await source("draw.set_pixel", {
        assetId: id,
        layerId,
        x: paintPoint[0],
        y: paintPoint[1],
        color: "#fff4d8",
      });
    }
    const expected = await single(source, id);
    if (manual) {
      assert.notEqual(
        expected.metadata.sha256.rgba,
        unpainted.metadata.sha256.rgba,
      );
      assert.deepEqual(expected.metadata.bounds, unpainted.metadata.bounds);
      assert.deepEqual(expected.metadata.alpha, unpainted.metadata.alpha);
      assert.deepEqual(
        get(decode(expected.png), ...paintPoint),
        [255, 244, 216, 255],
      );
    }
    assert.equal(
      expected.metadata.generatorPixelsChanged,
      i === subjects.length - 1,
    );
    assert.equal(
      expected.metadata.recipe.projection,
      kit ? "item-kit" : undefined,
    );
    fixture.push({ id, name, expected });
  }
  const ids = fixture.map(({ id }) => id);
  const originalSource = await state(source);
  const originalTarget = await state(target);
  const archive = await source("export.reusable_pack", { assetIds: ids });
  assert.equal(archive.mimeType, "application/zip");
  const bytes = Buffer.from(archive.data, "base64");
  const files = pack(archive);
  const manifest = json(files["manifest.json"]);
  assert.deepEqual(archive.metadata, manifest);
  assert.equal(manifest.schemaVersion, 1);
  assert.equal(manifest.assets.length, fixture.length);
  assert.equal(Object.keys(files).length, 1 + 2 * fixture.length);
  for (const [i, m] of manifest.assets.entries()) {
    assert.deepEqual(json(files[m.metadata]), fixture[i].expected.metadata);
    assert.deepEqual(Buffer.from(files[m.image]), fixture[i].expected.png);
  }
  assert.deepEqual(
    await state(source),
    originalSource,
    "pack export is read-only",
  );
  assert.deepEqual(await state(target), originalTarget);
  assert.equal(
    new Set(fixture.map(({ expected }) => expected.metadata.sha256.rgba)).size,
    fixture.length,
  );
  await writeFile(join(output, "workshop-reusable-pack.zip"), bytes);
  await writeFile(join(output, "manifest.json"), files["manifest.json"]);

  // Replace the last member's reported RGBA digest; all prior members are valid.
  const bad = corruptLast(files, manifest);
  await assert.rejects(target("import.reusable_pack", { data: bad }));
  assert.deepEqual(
    await state(target),
    originalTarget,
    "rejected pack must not create assets, history, or a redo point",
  );
  assert.deepEqual(await state(source), originalSource);

  const request = { data: archive.data };
  const success = await target("import.reusable_pack", request);
  const firstIds = await verify(fixture, target, success);
  const afterImport = await state(target);
  assert.equal(
    afterImport.workspace.assets.length,
    originalTarget.workspace.assets.length + fixture.length,
  );
  assert.equal(
    afterImport.history.history[0].parent,
    originalTarget.history.head,
  );
  assert.equal(
    afterImport.history.history.length,
    originalTarget.history.history.length + 1,
  );
  assert.equal(
    afterImport.history.history[0].operation,
    "import.reusable_pack",
  );
  await target("history.undo");
  assert.deepEqual(
    baseView((await state(target)).workspace),
    baseView(originalTarget.workspace),
    "one undo removes all six",
  );
  await target("history.redo");
  assert.deepEqual(
    baseView((await state(target)).workspace),
    baseView(afterImport.workspace),
    "one redo restores all six",
  );
  await verify(fixture, target, success);

  const secondIds = await verify(
    fixture,
    target,
    await target("import.reusable_pack", request),
  );
  assert.ok(
    firstIds.every((id) => !secondIds.includes(id)),
    "re-import creates independent IDs",
  );
  assert.equal(
    (await state(target)).workspace.assets.length,
    originalTarget.workspace.assets.length + 2 * fixture.length,
  );
  await verify(fixture, target, success);
  const dup = (
    await target("asset.duplicate", {
      assetId: secondIds[0],
      name: "Independent pack fork",
    })
  ).assetId;
  const { asset } = await target("asset.inspect", { assetId: dup });
  await target("draw.set_pixel", {
    assetId: dup,
    layerId: asset.layers[0].id,
    x: 1,
    y: 1,
    color: "#ff00ff",
  });
  assert.notEqual(
    (await single(target, dup)).metadata.sha256.rgba,
    fixture[0].expected.metadata.sha256.rgba,
  );
  await verify(fixture, target, success);

  const cli = (projectId, tool, options) => {
    const r = spawnSync(process.execPath, ["cli.js", tool, "-"], {
      env,
      input: JSON.stringify({ projectId, ...options }),
      encoding: "utf8",
      timeout: 20_000,
    });
    assert.equal(r.status, 0, r.stderr + r.stdout);
    return JSON.parse(r.stdout).result;
  };
  const cliZip = cli(sourceProject, "export.reusable_pack", { assetIds: ids });
  assert.deepEqual(pack(cliZip), files);
  await verify(
    fixture,
    target,
    cli(targetProject, "import.reusable_pack", { data: cliZip.data }),
  );

  await mcpClient.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: ["mcp.js", "--compact"],
      env,
    }),
  );
  const mcp = async (projectId, tool, options) => {
    const r = await mcpClient.callTool({
      name: "system.invoke",
      arguments: { projectId, tool, args: options },
    });
    assert.ok(
      !r.isError && r.structuredContent?.ok,
      JSON.stringify(r.structuredContent),
    );
    return r.structuredContent.result;
  };
  const mcpZip = await mcp(sourceProject, "export.reusable_pack", {
    assetIds: ids,
  });
  assert.deepEqual(pack(mcpZip), files);
  await verify(
    fixture,
    target,
    await mcp(targetProject, "import.reusable_pack", { data: mcpZip.data }),
  );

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
  const go = (p, id) =>
    page.goto(
      server.url +
        "?project=" +
        encodeURIComponent(p) +
        "&asset=" +
        encodeURIComponent(id),
    );
  await go(sourceProject, ids[0]);
  await button("Export reusable asset pack ZIP").click();
  for (const { name } of fixture)
    await dialog.getByRole("checkbox", { name, exact: true }).check();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button("Download pack ZIP", dialog).click(),
  ]);
  const downloaded = await readFile(await download.path());
  assert.deepEqual(unzipSync(downloaded), files);
  await go(targetProject, guard.assetId);
  await page.locator('[data-do="importMenu"]').click();
  await page
    .getByText("Import reusable asset pack ZIP", { exact: true })
    .click();
  await dialog.locator("[name=archive]").setInputFiles({
    name: "workshop-reusable-pack.zip",
    mimeType: "application/zip",
    buffer: downloaded,
  });
  const awaiting = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/call") &&
      r.request().postDataJSON()?.tool === "import.reusable_pack",
  );
  await button("Import pack", dialog).click();
  const response = await (await awaiting).json();
  assert.ok(response.ok, response.error?.message);
  await dialog.waitFor({ state: "hidden" });
  const browserIds = await verify(fixture, target, response.result);
  await page.waitForFunction(
    async (id) => (await import("/app.js")).s.id === id,
    browserIds[0],
  );
  assert.deepEqual(errors, []);
  await page.screenshot({ path: join(output, "opened-pack-in-studio.png") });
  assert.deepEqual(await state(source), originalSource);
  assert.deepEqual(
    (await target("style.get")).style,
    originalTarget.workspace.style,
  );
  assert.deepEqual(
    await single(target, guard.assetId),
    untouchedGuard,
    "existing same-name asset is not overwritten",
  );
  await writeFile(
    join(output, "verified.json"),
    JSON.stringify(
      {
        count: fixture.length,
        classicOnly: classic,
        routes: ["SDK", "CLI", "MCP stdio", "Chromium Studio"],
        validated: [
          "matching PNG/RGBA",
          "pixel-space pivot and collision",
          "provenance",
          "atomic failure/undo/redo",
          "existing same-name asset and style preserved",
          "no overwrite on repeat",
        ],
        members: fixture.map(({ expected }) => expected.metadata),
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "PASS: six coherent reusable pack members, rejected invalid last member atomically, one undo/redo, duplicate independence; SDK, CLI, MCP and Chromium.",
  );
} finally {
  await mcpClient.close();
  await browser?.close();
  await server?.stop();
  app.close();
  await rm(scratch, { recursive: true, force: true, maxRetries: 5 });
}
