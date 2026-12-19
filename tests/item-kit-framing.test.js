import test from "node:test";
import assert from "node:assert/strict";
import { unzipSync } from "fflate";
import { Engine } from "../core/index.js";
import { resize, decode } from "../core/raster.js";
import { render } from "../sdk.js";

const prior = {
  potion: "5d28a23743c60e2762da7968cc9182d2d8fcaf58aee0a507dec97d041c3ee951",
  mushroom: "a6532da72b401d244ff71a82853dc0a4a64e04aced529864be2fc54431aa45ac",
  chest: "9e66a98a25cebfd468c6022901313127a477aee9e67390dbb3ed72c5979d35ab",
};
const base = {
  projection: "item-kit",
  style: "pixel",
  width: 32,
  height: 32,
  resolution: 32,
  seed: 222,
};
const opaque = ({ data }) =>
  data.filter((v, i) => i % 4 === 3 && v === 255).length;

test("Full grows supported subjects, preserves legacy bytes, and keeps the true pixel block grid", () => {
  for (const [kind, priorHash] of Object.entries(prior)) {
    const o = { ...base, kind, shadow: false, light: "left" };
    const old = render(o);
    assert.equal(
      old.validation.sha256,
      priorHash,
      kind + " original legacy RGBA",
    );
    assert.equal(old.recipe.framing, undefined);
    assert.ok(
      opaque(decode(render({ ...o, framing: "full" }).png)) >=
        opaque(decode(old.png)) * 1.2,
      kind + " gains actual visible pixels",
    );
    for (const light of ["left", "right"])
      for (const shadow of [false, true]) {
        const full = { ...o, framing: "full", light, shadow };
        const first = render(full);
        const large = render({ ...full, width: 64, height: 64 });
        const sourceImage = decode(first.png);
        assert.equal(
          first.validation.status,
          "Passed",
          kind + ": Full framing leaves clear margins",
        );
        assert.equal(first.recipe.framing, "full");
        assert.deepEqual(decode(large.png), resize(sourceImage, 64, 64));
        assert.deepEqual(render(first.recipe).png, first.png);
        assert.equal(
          first.layers.some(({ name }) => name === "Ground shadow"),
          shadow,
        );
      }
  }
  assert.throws(() => render({ ...base, kind: "lantern", framing: "full" }));
  const { projection, ...classic } = base;
  assert.throws(() => render({ ...classic, kind: "potion", framing: "full" }));
});

test("preview, editable generation, reusable asset export and portable file restore retain Full and the pivot", (t) => {
  const e = new Engine(":memory:");
  t.after(() => e.store.db.close());
  const call = (tool, args = {}) => {
    const r = e.call(tool, args);
    assert.ok(r.ok, tool + ": " + r.error?.message);
    return r.result;
  };
  const preview = call("generator.preview", {
    ...base,
    kind: "potion",
    framing: "full",
    width: 64,
    height: 64,
    shadow: false,
  });
  const { assetId } = call("generator.create", preview.recipe);
  const before = call("export.reusable_asset", { assetId });
  const { metadata } = before;
  assert.deepEqual(
    [
      metadata.recipe.framing,
      metadata.pivot,
      metadata.pixelGrid.step,
      metadata.pixelGrid.aligned,
    ],
    ["full", [32, 50], 2, true],
  );
  assert.equal(metadata.sha256.rgba, preview.validation.sha256);
  const files = unzipSync(Buffer.from(before.data, "base64"));
  assert.deepEqual(
    Buffer.from(files["asset.png"]),
    Buffer.from(preview.data, "base64"),
  );
  assert.deepEqual(JSON.parse(Buffer.from(files["asset.json"])), metadata);
  const saved = call("project.export_file");
  const { id: projectId } = call("project.import_file", { data: saved.data });
  const restored = call("export.reusable_asset", { projectId, assetId });
  assert.deepEqual(restored.metadata, metadata);
  assert.deepEqual(unzipSync(Buffer.from(restored.data, "base64")), files);
  const originalPreview = call("generator.preview", {
    ...preview.recipe,
    projectId,
    framing: "original",
  });
  assert.equal(originalPreview.recipe.framing, undefined);
  const remix = call("generator.remix", {
    projectId,
    assetId,
    patch: { framing: "original" },
  });
  assert.notEqual(remix.assetId, assetId);
  const plain = call("export.reusable_asset", { projectId, assetId: remix.assetId });
  assert.equal(plain.metadata.recipe.framing, undefined);
  assert.equal(plain.metadata.sha256.rgba, originalPreview.validation.sha256);
  assert.notEqual(plain.metadata.sha256.rgba, metadata.sha256.rgba);
  assert.equal(call("export.reusable_asset", { projectId, assetId }).metadata.recipe.framing, "full");
});
