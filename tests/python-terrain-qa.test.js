// Optional local OpenCV verification, not a dependency of default Node tests.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

const python = process.env.SPRITEFORGE_TEST_PYTHON
test('native terrain raster diagnostics: controlled seams, near-copy patterns, and real map crops',
    { skip: !python }, () => {
      const result = spawnSync(python, ['scripts/check-python-terrain-qa.py'], {
        encoding: 'utf8', timeout: 20000, maxBuffer: 256*1024
      })
      assert.equal(result.status, 0, result.stderr || String(result.error))
      assert.match(result.stderr, /Ran 4 tests/)
      assert.match(result.stderr, /OK/)
    })
