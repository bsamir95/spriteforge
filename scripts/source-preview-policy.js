import assert from 'node:assert/strict'

// The source ZIP is a curated runnable preview, not a copy of the Git checkout.
// Keep the named native inputs required by its public test command. Do not add
// a suffix wildcard here: a tracked sample is not automatically approved for
// redistribution (and archived research/workspaces are not runtime dependencies).
export const sourcePreviewProfile = 'curated-source-preview'
export const sourcePreviewTests = Object.freeze([
  'tests/base-tile-atlas.test.js',
  'tests/asset-search.test.js',
  'tests/asset-library.test.js',
  'tests/terrain-variety.test.js',
  'tests/style-family-production.test.js',
  'tests/reference-formats.test.js',
  'tests/skeleton-portable-validation.test.js',
  'tests/source-preview-policy.test.js',
])
export const sourcePreviewSamples = Object.freeze([
  'sample/PROMPTS.md',
  'sample/cottage.png',
  'sample/woodland.png',
  // Small original opt-in style example; no large proof archives.
  'sample/pro-style-world-f/style-profile.json',
  // The existing README scene screenshot depicts adapted CC0 references;
  // keep its attribution link and source record, not the external rasters.
  'sample/reference-to-game-holdouts/README.az.md',
  'sample/reference-to-game-holdouts/sources.json',
  // Four original, frozen portable rig fixtures used by the source test suite.
  'sample/character-compact-rig-pro/art/compact-walk.spriteforge',
  'sample/character-compact-rig-pro/art/walk-art-proof.json',
  'sample/character-stylized-walk-pro/art/styled-walk.spriteforge',
  'sample/character-stylized-walk-pro/art/walk-art-proof.json',
  'sample/character-archetype-pro/woman/woman.spriteforge',
  'sample/character-archetype-pro/woman/proof.json',
  'sample/character-archetype-pro/knight/knight.spriteforge',
  'sample/character-archetype-pro/knight/knight-proof.json',
].sort())
export const sourcePreviewLimits = Object.freeze({
  unpackedBytes: 96 * 1024 * 1024,
  archiveBytes: 32 * 1024 * 1024,
})
export function makeSourceInventory(paths) {
  const inventory = {
    schemaVersion: 1,
    profile: sourcePreviewProfile,
    fullRegression: false,
    testCommand: 'npm run test:source',
    tests: [...sourcePreviewTests],
    paths,
  }
  validateSourceInventory(inventory)
  return inventory
}

export function validateSourceInventory(recorded) {
  assert.equal(recorded.schemaVersion, 1)
  assert.equal(recorded.profile, sourcePreviewProfile, 'Unsupported source preview profile')
  assert.equal(recorded.fullRegression, false, 'A curated source preview cannot claim the full regression')
  assert.equal(recorded.testCommand, 'npm run test:source')
  assert.deepEqual(recorded.tests, sourcePreviewTests)
  const paths = recorded.paths
  assert.ok(Array.isArray(paths) && paths.every(path => typeof path === 'string' &&
    path.split('/').every(part => /^[A-Za-z0-9_.-]+$/.test(part) && part !== '.' && part !== '..')),
    'Unsafe source inventory path')
  const scope = new Set(paths)
  assert.equal(scope.size, paths.length, 'Duplicate paths in source inventory')
  assert.deepEqual(paths, [...paths].sort(), 'Source inventory must be sorted')
  assert.deepEqual(paths.filter(path => path.startsWith('sample/')), sourcePreviewSamples, 'Unreviewed or missing source sample')
  for (const path of sourcePreviewTests) assert.ok(scope.has(path), 'Missing source preview test: ' + path)
  return scope
}
