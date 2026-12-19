import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { unzipSync } from "fflate";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { studio } from "../sdk.js";
import { decode } from "../core/raster.js";
import { testServer } from "../scripts/test-server.js";

const subjects = ["lantern", "potion", "chest", "gem", "rock", "mushroom"];
const hash = (data) => createHash("sha256").update(data).digest("hex");
const editPreview = "workflow.kit_edit_preview";
const editCommit = "workflow.kit_edit_commit";
const runRoutes = process.env.SPRITEFORGE_KIT_EDIT_ROUTE_CHECK === "1";
const output = process.env.SPRITEFORGE_KIT_EDIT_OUTPUT;
const unwrap = (r) => {
  assert.ok(r.ok, r.error?.message);
  return r;
};
const unchanged = (a, b) => {
  assert.equal(a.version, b.version);
  assert.equal(a.result.head, b.result.head);
  assert.deepEqual(a.result.assets, b.result.assets);
  assert.deepEqual(a.result.style, b.result.style);
};
const recipe = {
  version: 1,
  operations: [
    { type: "margin", pixels: 2 },
    { type: "outline", color: "#21192e" },
    { type: "pivot", x: 0.5, y: 0.75 },
    { type: "resize", scale: 2 },
    { type: "mirror", axis: "x" },
  ],
};
const readPng = (image) => {
  const bytes = Buffer.from(image.data, "base64");
  assert.equal(hash(bytes), image.pngSha256);
  const decoded = decode(bytes);
  assert.deepEqual([decoded.w, decoded.h], [image.width, image.height]);
  return bytes;
};
const viewSignature = ({ result }) =>
  result.items.map(({ assetId, before, after, qa }) => ({
    assetId,
    beforeHash: before.pngSha256,
    afterHash: after.pngSha256,
    before: before.data,
    after: after.data,
    qa,
  }));
const sourceBase = (recipe = {}) => ({
  style: "pixel",
  width: 32,
  height: 32,
  resolution: 32,
  shadow: false,
  ...recipe,
});

test("six-item Kit Edit preview shares one PNG contract, commits exactly once, and has no partial state", async (t) => {
  const dir = runRoutes
    ? await mkdtemp(join(tmpdir(), "spriteforge-kit-edit-test-"))
    : null;
  const database = dir ? join(dir, "test.sqlite") : ":memory:";
  const app = studio({ database });
  let server, client;
  t.after(async () => {
    await client?.close();
    await server?.stop();
    app.close();
    if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 5 });
  });
  const projectId = (
    await app.call("project.create", { name: "Kit Edit six-item preview" })
  ).result.id;
  const sdk = (tool, args = {}) => app.call(tool, { projectId, ...args });
  const state = () => sdk("workspace.inspect");
  const history = async () => (await sdk("history.list")).result.history;
  const assets = await Promise.all(
    subjects.map(
      async (kind, i) =>
        (
          await sdk(
            "generator.create",
            sourceBase({
              kind,
              seed: 37 + i * 23,
              name: kind + " edit fixture",
            }),
          )
        ).result,
    ),
  );
  // Keep one asset convention the workflow is expected to transform when mirroring/resizing.
  await sdk("asset.update", {
    assetId: assets[0].assetId,
    patch: { collision: { x: 7, y: 12, width: 9, height: 8 } },
  });
  const input = {
    assetIds: assets.map(({ assetId }) => assetId),
    recipe,
    expectedVersion: (await state()).version,
  };
  const initial = await state();
  const initialHistory = await history();
  const preview = await sdk(editPreview, input);
  assert.equal(preview.result.items.length, 6);
  assert.equal(
    preview.result.pass,
    true,
    JSON.stringify(preview.result.items.map((i) => i.qa)),
  );
  assert.ok(preview.result.previewToken);
  for (const [i, item] of preview.result.items.entries()) {
    assert.equal(item.assetId, input.assetIds[i]);
    assert.equal(item.qa.pass, true, JSON.stringify(item.qa));
    const before = await sdk("export.reusable_asset", {
      assetId: item.assetId,
    });
    const bytes = unzipSync(Buffer.from(before.result.data, "base64"))[
      "asset.png"
    ];
    assert.deepEqual(readPng(item.before), Buffer.from(bytes));
    assert.ok(readPng(item.after).length > 100);
    assert.equal(item.before.width, 32);
    assert.equal(item.before.height, 32);
    assert.deepEqual([item.after.width, item.after.height], [72, 72]);
    assert.notEqual(item.before.pngSha256, item.after.pngSha256);
  }
  unchanged(await state(), initial);
  assert.deepEqual(await history(), initialHistory);
  const repeated = await sdk(editPreview, input);
  assert.deepEqual(viewSignature(repeated), viewSignature(preview));
  assert.equal(repeated.result.previewToken, preview.result.previewToken);

  const mismatch = {
    ...input,
    recipe: {
      ...recipe,
      operations: recipe.operations.map((op) =>
        op.type === "pivot" ? { ...op, x: 0.25 } : op,
      ),
    },
    previewToken: preview.result.previewToken,
  };
  await assert.rejects(sdk(editCommit, mismatch));
  const invalid = {
    ...input,
    assetIds: [...input.assetIds.slice(0, 5), "missing-kit-asset"],
    previewToken: preview.result.previewToken,
  };
  await assert.rejects(sdk(editCommit, invalid));
  unchanged(await state(), initial);
  assert.deepEqual(await history(), initialHistory);

  // An unrelated edit makes the optimistic version stale. Even replacing the outer version cannot bless stale pixels.
  await sdk("project.update", {
    name: "Kit Edit fixture after a concurrent edit",
  });
  const now = await state();
  const latestHistory = await history();
  await assert.rejects(
    sdk(editCommit, { ...input, previewToken: preview.result.previewToken }),
  );
  await assert.rejects(
    sdk(editCommit, {
      ...input,
      expectedVersion: now.version,
      previewToken: preview.result.previewToken,
    }),
  );
  unchanged(await state(), now);
  assert.deepEqual(await history(), latestHistory);
  const ready = { ...input, expectedVersion: now.version };
  const newPreview = await sdk(editPreview, ready);
  assert.deepEqual(viewSignature(newPreview), viewSignature(preview));
  const argsCommit = { ...ready, previewToken: newPreview.result.previewToken };

  let result;
  if (runRoutes) {
    server = await testServer(database);
    const rest = async (tool, args) => {
      const response = await fetch(server.url + "/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tool, args: { projectId, ...args } }),
      });
      return unwrap(await response.json());
    };
    const viaRest = await rest(editPreview, ready);
    const env = { ...process.env, SPRITEFORGE_DB: database };
    const cli = spawnSync(process.execPath, ["cli.js", editPreview, "-"], {
      env,
      input: JSON.stringify({ projectId, ...ready }),
      encoding: "utf8",
      maxBuffer: 4 * 1024 * 1024,
      timeout: 20_000,
    });
    assert.equal(cli.status, 0, cli.stderr + cli.stdout);
    const viaCli = unwrap(JSON.parse(cli.stdout));
    client = new Client({ name: "kit-edit-preview-check", version: "1" });
    await client.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["mcp.js", "--compact"],
        env,
      }),
    );
    const { expectedVersion, ...inner } = ready;
    const viaMcp = await client.callTool({
      name: "system.invoke",
      arguments: { projectId, expectedVersion, tool: editPreview, args: inner },
    });
    assert.equal(viaMcp.isError, false);
    for (const route of [viaRest, viaCli, unwrap(viaMcp.structuredContent)]) {
      assert.deepEqual(viewSignature(route), viewSignature(newPreview));
      assert.equal(route.result.previewToken, argsCommit.previewToken);
    }
    unchanged(await state(), now);
    result = await rest(editCommit, argsCommit);
  } else result = await sdk(editCommit, argsCommit);

  const after = await state();
  const followingHistory = await history();
  assert.equal(followingHistory.length, latestHistory.length + 1);
  assert.equal(followingHistory[0].parent, now.result.head);
  assert.equal(followingHistory[0].operation, editCommit);
  assert.deepEqual(after.result.style, now.result.style);
  const committedIds = result.result.assetIds;
  assert.equal(committedIds.length, 6);
  assert.equal(new Set(committedIds).size, 6);
  assert.ok(committedIds.every((id) => !input.assetIds.includes(id)));
  assert.deepEqual(
    after.result.assets.filter((a) => input.assetIds.includes(a.id)),
    now.result.assets,
  );
  for (const [i, id] of committedIds.entries()) {
    const exported = await sdk("export.reusable_asset", { assetId: id });
    const parts = unzipSync(Buffer.from(exported.result.data, "base64"));
    const expected = newPreview.result.items[i].after;
    assert.deepEqual(Buffer.from(parts["asset.png"]), readPng(expected));
    const metadata = JSON.parse(Buffer.from(parts["asset.json"]));
    assert.deepEqual(metadata.pivot, [
      metadata.width / 2,
      metadata.height * 0.75,
    ]);
    assert.deepEqual(
      [metadata.width, metadata.height],
      [expected.width, expected.height],
    );
    if (i === 0)
      assert.deepEqual(metadata.collision, {
        x: 36,
        y: 28,
        width: 18,
        height: 16,
      });
  }
  if (output) {
    await mkdir(output, { recursive: true });
    const pack = await sdk("export.reusable_pack", { assetIds: committedIds });
    const bytes = Buffer.from(pack.result.data, "base64");
    await writeFile(join(output, "kit-edit-pack.zip"), bytes);
    await writeFile(
      join(output, "manifest.json"),
      unzipSync(bytes)["manifest.json"],
    );
    await writeFile(
      join(output, "verified.json"),
      JSON.stringify(
        {
          operations: recipe.operations,
          count: committedIds.length,
          routes: runRoutes ? ["SDK", "REST", "CLI", "MCP stdio"] : ["SDK"],
          previewHashes: viewSignature(newPreview).map(
            ({ assetId, beforeHash, afterHash }) => ({
              assetId,
              beforeHash,
              afterHash,
            }),
          ),
        },
        null,
        2,
      ) + "\n",
    );
  }
  await assert.rejects(sdk(editCommit, argsCommit));
  unchanged(await state(), after);
  await sdk("history.undo");
  const undone = await state();
  assert.equal(undone.result.head, now.result.head);
  assert.deepEqual(undone.result.assets, now.result.assets);
  await sdk("history.redo");
  const redone = await state();
  assert.equal(redone.result.head, after.result.head);
  assert.deepEqual(redone.result.assets, after.result.assets);
});

test("in-place only updates supported plain raster; one unsupported member blocks the entire batch", async (t) => {
  const app = studio({ database: ":memory:" });
  t.after(() => app.close());
  const sdk = (tool, args = {}) => app.call(tool, args);
  const make = async (name) => {
    const { asset, assetId } = (
      await sdk("asset.create", { name, width: 32, height: 32 })
    ).result;
    await sdk("draw.set_pixel", { assetId, x: 9, y: 12, color: "#ff0000" });
    return { assetId, layerId: asset.layers[0].id };
  };
  const good = await make("Correct opaque item");
  const bad = await make("Unsupported half-transparent item");
  await sdk("layer.update", { ...bad, patch: { opacity: 0.5 } });
  const start = await sdk("workspace.inspect");
  const history = (await sdk("history.list")).result.history;
  const args = {
    assetIds: [good.assetId, bad.assetId],
    mode: "in-place",
    expectedVersion: start.version,
    recipe: {
      version: 1,
      operations: [
        { type: "remap", mapping: [{ from: "#ff0000", to: "#00ff00" }] },
      ],
    },
  };
  const preview = await sdk(editPreview, args);
  assert.equal(preview.result.pass, false);
  assert.deepEqual(
    preview.result.items.map(({ qa }) => qa.pass),
    [true, false],
  );
  await assert.rejects(
    sdk(editCommit, { ...args, previewToken: preview.result.previewToken }),
  );
  unchanged(await sdk("workspace.inspect"), start);
  assert.deepEqual((await sdk("history.list")).result.history, history);

  const ready = { ...args, assetIds: [good.assetId] };
  const allowed = await sdk(editPreview, ready);
  const committed = await sdk(editCommit, {
    ...ready,
    previewToken: allowed.result.previewToken,
  });
  assert.deepEqual(committed.result.assetIds, [good.assetId]);
  const exported = await sdk("export.reusable_asset", {
    assetId: good.assetId,
  });
  const parts = unzipSync(Buffer.from(exported.result.data, "base64"));
  assert.deepEqual(
    Buffer.from(parts["asset.png"]),
    readPng(allowed.result.items[0].after),
  );
  await sdk("history.undo");
  assert.deepEqual(
    (await sdk("workspace.inspect")).result.assets,
    start.result.assets,
  );
});

test('shared workflow routes require a preview, forbid editing approved sources, and round-trip recipe provenance', async () => {
  const app = studio({ database: ':memory:' })
  try {
    const projectId = (await app.call('project.create', { name: 'Kit provenance' })).result.id
    const call = (tool, args = {}) => app.call(tool, { ...args, projectId })
    const { assetId } = (await call('generator.create', sourceBase({ kind: 'potion', seed: 49 }))).result
    const kitEdit = { assetIds: [assetId], recipe: { version: 1, operations: [
      { type: 'margin', pixels: 1 }, { type: 'resize', scale: 2 }, { type: 'mirror', axis: 'x' },
    ] } }
    const preview = await call('workflow.preview', { kitEdit })
    assert.ok(preview.result.pass)
    assert.equal(preview.result.previewToken, (await call(editPreview, kitEdit)).result.previewToken)
    await assert.rejects(call('workflow.batch', { kitEdit: { ...kitEdit, previewToken: preview.result.previewToken } }))
    const committed = await call('workflow.batch', { expectedVersion: preview.version,
      kitEdit: { ...kitEdit, previewToken: preview.result.previewToken } })
    assert.equal(committed.version, preview.version + 1)
    const pack = (await call('export.reusable_pack', { assetIds: committed.result.assetIds })).result
    const imported = (await call('import.reusable_pack', { data: pack.data })).result
    const outputAssetId = imported.assetIds[0]
    const result = (await call('export.reusable_asset', { assetId: outputAssetId })).result
    assert.equal(result.metadata.sha256.png, preview.result.items[0].after.pngSha256)
    assert.equal(result.metadata.pixelGrid.step, 2)
    assert.deepEqual(result.metadata.kitEdit.recipe, kitEdit.recipe)
    assert.equal(result.metadata.kitEdit.source.assetId, assetId)
    await call('asset.approve', { assetId, approved: true, confirm: true })
    const approved = await call(editPreview, kitEdit)
    assert.equal(approved.result.pass, false)
    assert.equal(approved.result.items[0].qa.code, 'APPROVED')
  } finally { app.close() }
})
