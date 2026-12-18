import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  bitmap,
  blit,
  bounds,
  decode,
  get,
  hex,
  png,
  resize,
  set,
} from "../core/raster.js";

const palette = Object.freeze({
  ink: "#302334",
  shadow: "#716071",
  umber: "#572f36",
  oak: "#87513d",
  leather: "#ac7148",
  tan: "#ce9662",
  sand: "#ecc47f",
  cream: "#f7df9a",
  ivy: "#294e49",
  fern: "#4e7556",
  moss: "#79a161",
  lime: "#b7c977",
  deep: "#384c66",
  teal: "#4e7982",
  aqua: "#81a7a1",
  foam: "#c0d2b4",
  brick: "#7c4550",
  clay: "#ae6259",
  rose: "#db8c73",
});
import { studio } from "../sdk.js";

const seeds = [12, 48, 81, 139, 267, 512];
const sizes = [32, 64];
const subjects = ["lantern", "potion", "chest", "gem", "rock", "mushroom"];
const perspective = "Three-quarter item sheet";
const profile = {
  renderer: "pixel",
  locked: true,
  palette: Object.values(palette),
  outlineColor: palette.ink,
  lighting: "Upper left",
  perspective,
  shadow: "Disabled in verification",
};
const digest = (data) => createHash("sha256").update(data).digest("hex");
const reducedHash = ({ data }) => digest(data);
const output = process.argv[2] ?? "output/procedural-native-item-pack";
const studioApi = studio({ database: ":memory:" });
const request = async (tool, args) => (await studioApi.call(tool, args)).result;
function audit(rendered, recipe, kind, size, seed, expectedShadow) {
  const b = decode(rendered);
  assert.deepEqual([b.w, b.h], [size, size], "decoded PNG dimensions");
  assert.deepEqual(
    [
      recipe.kind,
      recipe.seed,
      recipe.style,
      recipe.width,
      recipe.height,
      recipe.revision,
      recipe.resolution,
      recipe.light,
      recipe.shadow,
    ],
    [kind, seed, "pixel", size, size, 2, 32, "left", expectedShadow],
    "recipe metadata",
  );
  const lattice = Math.max(
    1,
    Math.min(
      Math.floor(Math.min(size, size) / 16),
      Math.round(size / recipe.resolution),
    ),
  );
  assert.equal(lattice, size / 32, "expected pixel lattice");
  const bb = bounds(b);
  assert.ok(
    bb &&
      bb.x >= lattice &&
      bb.y >= lattice &&
      bb.x + bb.w <= size - lattice &&
      bb.y + bb.h <= size - lattice,
    kind + " " + seed + " canvas margins",
  );
  const locked = new Set(profile.palette);
  const actual = new Set();
  let opaque = 0,
    translucent = 0,
    transparent = 0;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const value = get(b, x, y);
      if (value[3]) {
        if (value[3] === 255) {
          assert.ok(locked.has(hex(value)), "opaque artwork escaped palette");
          opaque++;
        } else {
          assert.ok(
            expectedShadow && [52, 88].includes(value[3]),
            "unexpected partial alpha",
          );
          assert.equal(hex(value), palette.ink, "ground-shadow tint");
          translucent++;
        }
        actual.add(hex(value));
      } else {
        transparent++;
        assert.deepEqual(value, [0, 0, 0, 0], "clean transparent pixels");
      }
      if (lattice > 1)
        assert.deepEqual(
          value,
          get(
            b,
            Math.floor(x / lattice) * lattice,
            Math.floor(y / lattice) * lattice,
          ),
          "pixel lattice",
        );
    }
  assert.ok(
    opaque / lattice ** 2 >= 60 && actual.has(palette.ink),
    kind + " visible art with shared outline",
  );
  assert.ok(transparent, "expected transparency");
  return {
    image: b,
    metrics: {
      bounds: bb,
      lattice,
      alpha: { opaque, translucent, transparent },
      colors: [...actual].sort(),
    },
  };
}
function differences(a, b) {
  let changed = 0,
    silhouette = 0;
  for (let k = 0; k < a.data.length; k += 4) {
    if (!a.data.subarray(k, k + 4).equals(b.data.subarray(k, k + 4))) changed++;
    if (a.data[k + 3] !== b.data[k + 3]) silhouette++;
  }
  return { changed, silhouette };
}
const preview = (kind, width, seed, shadow = false) =>
  request("generator.preview", {
    kind,
    style: "pixel",
    revision: 2,
    season: "summer",
    mood: "day",
    light: "left",
    shadow,
    width,
    height: width,
    resolution: 32,
    seed,
  });

const cell = 72;
const sheet = bitmap(12 * cell, 6 * cell);
const entries = [],
  variation = [],
  shadowControls = [],
  sizeComparisons = [];
await mkdir(output, { recursive: true });
try {
  const { style } = await request("style.update", { patch: profile });
  assert.ok(style.locked);
  assert.deepEqual(style.palette, profile.palette);
  assert.equal(style.outlineColor, profile.outlineColor);
  assert.ok(
    style.perspective === perspective && style.lighting === profile.lighting,
  );
  for (const [row, kind] of subjects.entries()) {
    const logical = new Map(sizes.map((size) => [size, []]));
    for (const [col, seed] of seeds.entries()) {
      const pair = [];
      for (const size of sizes) {
        const res = await preview(kind, size, seed);
        assert.equal(res.mimeType, "image/png");
        assert.equal(res.validation.visual, "Human Review Required");
        assert.ok(!res.layers.includes("Shadow"));
        const rendered = Buffer.from(res.data, "base64");
        const repeat = await preview(kind, size, seed);
        assert.equal(repeat.data, res.data, "same-recipe PNG bytes");
        assert.deepEqual(repeat.recipe, res.recipe, "same recipe metadata");
        const { image, metrics } = audit(
          rendered,
          res.recipe,
          kind,
          size,
          seed,
          false,
        );
        assert.equal(
          res.validation.sha256,
          reducedHash(image),
          "preview metadata RGBA hash",
        );
        assert.deepEqual(
          res.validation.bounds,
          metrics.bounds,
          "preview metadata bounds",
        );
        logical.get(size).push(resize(image, 32, 32));
        pair.push(image);
        const file = kind + "-" + seed + "-" + size + ".png";
        await writeFile(join(output, file), rendered);
        entries.push({
          kind,
          seed,
          size,
          file,
          sha256: digest(rendered),
          recipe: res.recipe,
          layers: res.layers,
          ...metrics,
        });
      }
      const downsample = resize(pair[1], 32, 32);
      sizeComparisons.push({
        kind,
        seed,
        changedLogicalPixels: differences(pair[0], downsample).changed,
      });
      blit(sheet, resize(pair[0], 64, 64), 2 * col * cell + 4, row * cell + 4);
      blit(sheet, pair[1], (2 * col + 1) * cell + 4, row * cell + 4);
    }
    for (const [size, images] of logical) {
      let minChanged = Infinity,
        maxChanged = 0,
        minSilhouette = Infinity;
      for (let i = 0; i < images.length; i++)
        for (let j = 0; j < i; j++) {
          const { changed, silhouette } = differences(images[i], images[j]);
          minChanged = Math.min(minChanged, changed);
          minSilhouette = Math.min(minSilhouette, silhouette);
          maxChanged = Math.max(maxChanged, changed);
          assert.ok(
            changed >= 12,
            kind +
              " " +
              size +
              " variants " +
              seeds[i] +
              "/" +
              seeds[j] +
              " differ by " +
              changed +
              " pixels",
          );
        }
      variation.push({ kind, size, minChanged, maxChanged, minSilhouette });
    }
    const shadowPreview = await preview(kind, 64, seeds[0], true);
    assert.ok(shadowPreview.layers.includes("Shadow"));
    const shadowPng = Buffer.from(shadowPreview.data, "base64");
    const { metrics } = audit(
      shadowPng,
      shadowPreview.recipe,
      kind,
      64,
      seeds[0],
      true,
    );
    const file = kind + "-shadow-control.png";
    await writeFile(join(output, file), shadowPng);
    shadowControls.push({
      kind,
      file,
      seed: seeds[0],
      sha256: digest(shadowPng),
      recipe: shadowPreview.recipe,
      ...metrics,
    });
  }
} finally {
  studioApi.close();
}
assert.ok(
  shadowControls.some(({ alpha }) => alpha.translucent > 0),
  "at least one shadow baseline is visibly translucent",
);
assert.equal(entries.length, 72);
assert.equal(
  new Set(entries.map(({ sha256 }) => sha256)).size,
  72,
  "no duplicate exports",
);
await writeFile(join(output, "contact-sheet.png"), png(sheet));
await writeFile(
  join(output, "manifest.json"),
  JSON.stringify(
    {
      schemaVersion: 1,
      source: "generator.preview via Spriteforge SDK",
      profile,
      projectionNote:
        "The project art direction sets one family; subject recipes may depict flatter icon views instead of strict shared 3D camera geometry.",
      grid: "32 logical pixels; 64 output uses 2×2 blocks, but size-sensitive recipe detail may differ from the separate 32 render",
      visualStatus:
        "Human review required; variation metrics are not art approval",
      contactSheet: {
        file: "contact-sheet.png",
        rowSubjects: subjects,
        columnSeeds: seeds,
        pairSizes: sizes,
        cellSize: cell,
        displaySizes: [64, 64],
      },
      entries,
      variation,
      sizeComparisons,
      shadowControls,
    },
    null,
    2,
  ) + "\n",
);
console.log(
  "72 deterministic native PNGs validated with 6 separate shadow controls",
);
console.table(variation);
console.log(output);
