import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'

export default async (page, url) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const api = async (tool, args = {}) => {
    const response = await (await page.request.post(url + '/api/call', { data: { tool, args } })).json()
    assert.equal(response.ok, true, JSON.stringify(response.error))
    return response.result
  }
  const button = name => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  const open = async () => {
    await page.locator('#project').click()
    await page.getByText('Backup & recovery', { exact: true }).click()
    await dialog.getByRole('heading', { name: 'Backup & recovery' }).waitFor()
  }
  await page.setViewportSize({ width: 1200, height: 850 })
  assert.equal((await page.request.get(url + '/api/workspace-backup')).status(), 403)
  await api('project.update', { name: 'Before snapshot' })
  await api('history.snapshot', { name: 'Pinned before backup' })
  await api('project.create', { name: 'Another saved project' })
  await page.goto(url)
  await open()
  await dialog.getByText('For larger workspaces or full-history recovery, use the local CLI. No history is deleted.', { exact: false }).waitFor()
  await dialog.getByText('workspace-backup', { exact: true }).waitFor()
  await dialog.getByText('workspace-restore', { exact: true }).waitFor()
  const downloaded = page.waitForEvent('download')
  await button('Download workspace backup').click()
  const saved = await downloaded
  assert.match(saved.suggestedFilename(), /^spriteforge-workspace-.+\.sqlite$/)
  const snapshot = new DatabaseSync(await saved.path(), { readOnly: true })
  try {
    assert.equal(snapshot.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    assert.equal(snapshot.prepare('SELECT count(*) AS n FROM projects').get().n, 2)
    assert.ok(snapshot.prepare('SELECT count(*) AS n FROM revisions').get().n > 1)
    assert.equal(snapshot.prepare('SELECT name FROM snapshots WHERE project=?').get('woodland').name, 'Pinned before backup')
  } finally {
    snapshot.close()
  }

  // Simulate edits made after the backup. Recovery must not replace today's project or assets.
  const originalPreview = await api('render.preview', { assetId: 'campfire', frame: 0 })
  await api('project.update', { name: 'Current active project' })
  await api('asset.update', { assetId: 'campfire', patch: { name: 'Updated campfire' } })
  const current = await api('workspace.inspect')
  const file = dialog.getByLabel('Workspace backup file')
  await file.setInputFiles({ name: 'broken.sqlite', mimeType: 'application/octet-stream', buffer: Buffer.from('not a db') })
  await button('Inspect backup').click()
  await dialog.getByText('Choose a valid Spriteforge workspace backup under 64 MiB', { exact: true }).waitFor()
  assert.deepEqual((await api('workspace.inspect')).projects, current.projects)
  await file.setInputFiles(await saved.path())
  await button('Inspect backup').click()
  await button('Recover as new project').waitFor()
  const select = dialog.getByLabel('Project to recover')
  assert.equal(await select.locator('option').count(), 2)
  await select.selectOption('woodland')
  assert.deepEqual((await api('workspace.inspect')).projects, current.projects, 'inspection must not import')
  await dialog.getByLabel('Name for recovered copy').fill('Independent recovered copy')
  await button('Recover as new project').click()
  await page.locator('#project').getByText('Independent recovered copy', { exact: true }).waitFor()
  await dialog.waitFor({ state: 'hidden' })
  const activeProject = await api('workspace.inspect')
  const copy = activeProject.projects.find(x => x.name === 'Independent recovered copy')
  assert.ok(copy, 'independent copy was not listed')
  assert.notEqual(copy.id, 'woodland')
  assert.equal(copy.name, 'Independent recovered copy')
  const restoredProject = await api('workspace.inspect', { projectId: copy.id })
  assert.equal(restoredProject.assets.find(x => x.id === 'campfire').name, 'Campfire')
  assert.equal(activeProject.name, 'Current active project')
  assert.equal(activeProject.assets.find(x => x.id === 'campfire').name, 'Updated campfire')
  assert.equal((await api('render.preview', { projectId: copy.id, assetId: 'campfire', frame: 0 })).data, originalPreview.data)
  return { errors, workspaceBackup: 'verified download, invalid-file rejection, read-only inspection, and independent recovery' }
}
