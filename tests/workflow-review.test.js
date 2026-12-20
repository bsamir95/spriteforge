import assert from 'node:assert/strict'
import test from 'node:test'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { digest } from '../core/store.js'
import { Engine } from '../core/index.js'

const steps = [
  { tool: 'asset.create', args: { name: 'Blank first' }, as: 'blank' },
  { tool: 'generator.create', args: { width: 64, kind: 'oak', height: 64 }, as: 'oak' },
]
function state(e) {
  return [e.store.row('woodland'), ...['revisions', 'blobs', 'audit'].map(table =>
    e.store.db.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n)]
}

test('preview reports an earlier blank asset and an opt-in QA failure rolls back data/history', () => {
  const e = new Engine(':memory:')
  try {
    const before = state(e)
    const r = e.call('workflow.preview', { steps })
    assert.equal(r.ok, true)
    assert.equal(r.result.ephemeralIds, true)
    assert.equal(r.result.reviewScope, 'tracked-outputs')
    assert.equal(r.result.validation.status, 'Failed')
    assert.ok(!r.result.reviewToken)
    assert.equal(r.result.outputs.length, 2)
    assert.equal(r.result.outputs[0].errorCount, 1)
    assert.match(r.result.outputs[0].errors[0], /Empty frame/)
    assert.notEqual(r.result.outputs[1].status, 'Failed')
    assert.deepEqual(state(e), before)
    // The digest binds a plan, not consent. Even a correctly computed digest
    // cannot bypass actual quality validation inside the write transaction.
    const reviewToken = digest(JSON.stringify({ importantAliases: [], project: 'woodland', steps: [
      {args: {name: 'Blank first'}, as: 'blank', tool: 'asset.create'},
      {args: {height: 64, kind: 'oak', width: 64}, as: 'oak', tool: 'generator.create'},
    ], v: 1, version: r.version }))
    const invalid = e.call('workflow.batch', { steps, expectedVersion: r.version, reviewToken })
    assert.equal(invalid.error?.code, 'WORKFLOW_QA_FAILED')
    assert.deepEqual(state(e), before)
    assert.equal(e.call('workflow.batch', { steps }).ok, true, 'Legacy unreviewed batch accepts intermediate blanks')
  } finally { e.store.db.close() }
})

test('important review scope is explicit, stable across property order, version/plan bound and one Undo', () => {
  const e = new Engine(':memory:')
  try {
    const before = state(e)
    const importantAliases = ['oak']
    const r = e.call('workflow.preview', { steps, importantAliases })
    assert.equal(r.ok, true)
    assert.equal(r.result.unreviewedOutputs, 1)
    assert.equal(r.result.reviewScope, 'important-aliases')
    assert.deepEqual(r.result.outputs.map(o => o.aliases), [['oak']])
    assert.match(r.result.reviewToken, /^[a-f0-9]{64}$/)
    const repairedOrder = [steps[0], {...steps[1], args: {height: 64, width: 64, kind: 'oak'}}]
    const args = { steps: repairedOrder, importantAliases, reviewToken: r.result.reviewToken, expectedVersion: r.version }
    for (const patch of [{expectedVersion: undefined}, {expectedVersion: r.version + 1},
      {importantAliases: ['blank']}, {steps: [...steps].reverse()}])
      assert.equal(e.call('workflow.batch', {...args, ...patch}).error?.code, 'CONFLICT')
    assert.deepEqual(state(e), before)
    const success = e.call('workflow.batch', args)
    assert.equal(success.ok, true)
    assert.equal(success.version, r.version + 1)
    assert.notEqual(success.result.assetId, r.result.assetId)
    assert.equal(e.call('workflow.batch', args).error?.code, 'CONFLICT')
    const ids = success.result.steps.map(o => o.assetId)
    assert.ok(ids.every(id => e.store.load('woodland').p.assets[id]))
    assert.equal(e.call('history.undo').ok, true)
    assert.ok(ids.every(id => !e.store.load('woodland').p.assets[id]))
  } finally { e.store.db.close() }
})

test('compact MCP exposes review status, one native PNG and commits the pinned plan', async () => {
  const c = new Client({ name: 'workflow-review-test', version: '1' })
  await c.connect(new StdioClientTransport({ command: process.execPath, args: ['mcp.js', '--compact'],
    env: { PATH: process.env.PATH, SPRITEFORGE_DB: ':memory:' } }))
  try {
    const { structuredContent: failed, content } = await c.callTool({ name: 'workflow.preview', arguments: { steps } })
    assert.equal(failed.result.validation.status, 'Failed')
    assert.equal(content.filter(item => item.type === 'image').length, 1)
    const importantAliases = ['oak']
    const { structuredContent: preview } = await c.callTool({ name: 'workflow.preview',
      arguments: { steps, importantAliases } })
    const { structuredContent: saved } = await c.callTool({ name: 'workflow.batch', arguments: {
      steps, importantAliases, expectedVersion: preview.version, reviewToken: preview.result.reviewToken,
    } })
    assert.equal(saved.ok, true)
    assert.equal(saved.result.committed, true)
    assert.equal(saved.result.validation.visual, 'Human Review Required')
  } finally { await c.close() }
})
