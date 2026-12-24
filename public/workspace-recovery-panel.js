import { t, errorText, formatDate } from './i18n.js'

const backupLimit = 64 * 1024 * 1024
const studioHeaders = { 'x-studio': 'editor' }

async function checked(response) {
  if (response.ok) return response
  const data = await response.json().catch(() => null)
  throw Error(data?.error?.message || data?.error || 'Network error')
}

export function openWorkspaceRecovery({ dialog, esc, switchProject, toast }) {
  let review
  dialog('Backup & recovery', 'shield-check', [
    '<p>' + esc(t('Download a workspace backup with all projects and version history. Keep it somewhere separate.')) + '</p>',
    '<p><button type="button" class="outline" id="download-workspace-backup">' + esc(t('Download workspace backup')) + '</button></p>',
    '<p class="muted">' + esc(t('Recovery opens the saved project as a new editable copy. Existing projects stay unchanged. The copy does not include older revisions.')) + '</p>',
    '<label class="control">' + esc(t('Workspace backup file')) +
      '<input name="workspace" type="file" required accept=".sqlite,.db,application/octet-stream"></label>',
    '<div id="workspace-recovery-review" aria-live="polite" hidden>' +
      '<label class="control">' + esc(t('Project to recover')) + '<select name="source" disabled required></select></label>' +
      '<p class="muted" id="workspace-recovery-date"></p>' +
      '<label class="control">' + esc(t('Name for recovered copy')) + '<input name="copyName" type="text" maxlength="96" disabled></label></div>',
    '<p class="muted">' + esc(t('64 MiB workspace limit. A project that exceeds the editable-project size limit cannot be copied in the browser.')) + '</p>',
    '<p class="muted">' + esc(t('For larger workspaces or full-history recovery, use the local CLI. No history is deleted.')) + ' <code>workspace-backup</code> / <code>workspace-restore</code>.</p>',
    '<p role="status" id="workspace-recovery-status"></p>',
  ].join(''), 'Inspect backup', async ({ workspace, source, copyName }) => {
    if (workspace.size > backupLimit) throw Error(t('Workspace backup exceeds the 64 MiB browser limit'))
    const isRecovery = review && review.file === file.files[0]
    const original = file.files[0]
    const url = new URL('/api/workspace-recover', location.href)
    if (isRecovery) {
      url.searchParams.set('project', source)
      if (copyName) url.searchParams.set('name', copyName)
    }
    const response = await checked(await fetch(url, {
      method: 'POST',
      headers: { ...studioHeaders, 'Content-Type': 'application/octet-stream' },
      body: isRecovery ? review.file : workspace,
    }))
    const result = await response.json()
    if (isRecovery) {
      await switchProject(result.id)
      toast('Project recovered as a new copy')
      return
    }
    if (form.isConnected && original === file.files[0]) {
      review = { file: original, projects: result.projects }
      select.replaceChildren(...result.projects.map(({ id, name }) => new Option(name, id)))
      select.disabled = nameInput.disabled = false
      details.hidden = false
      submit.textContent = t('Recover as new project')
      showSelection()
    }
    return false
  })
  const form = document.querySelector('#workspace-recovery-review').closest('form')
  const file = form.elements.workspace
  const select = form.elements.source
  const nameInput = form.elements.copyName
  const details = form.querySelector('#workspace-recovery-review')
  const submit = form.querySelector('.actions .primary')
  const download = form.querySelector('#download-workspace-backup')
  const status = form.querySelector('#workspace-recovery-status')
  function showSelection() {
    const project = review?.projects.find(p => p.id === select.value)
    const date = form.querySelector('#workspace-recovery-date')
    date.textContent = project && Number.isFinite(Date.parse(project.created))
      ? t('Saved on {date}', { date: formatDate(project.created) }) : ''
    nameInput.value = project ? project.name.slice(0, 84) + t(' (recovered)') : ''
  }
  select.addEventListener('change', showSelection)
  file.addEventListener('change', () => {
    review = undefined
    details.hidden = true
    select.disabled = nameInput.disabled = true
    submit.textContent = t('Inspect backup')
    form.querySelector('#err').textContent = ''
  })
  download.addEventListener('click', async () => {
    download.disabled = true
    status.classList.remove('danger')
    status.textContent = t('Checking workspace backup…')
    try {
      const response = await checked(await fetch('/api/workspace-backup', { headers: studioHeaders }))
      const objectUrl = URL.createObjectURL(await response.blob())
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = 'spriteforge-workspace-' + new Date().toISOString().replace(/[:.]/g, '-') + '.sqlite'
      anchor.click()
      setTimeout(() => URL.revokeObjectURL(objectUrl), 30000)
      status.textContent = t('Workspace backup ready. Check your downloads.')
    } catch (error) {
      status.classList.add('danger')
      status.textContent = errorText(error)
    } finally {
      download.disabled = false
    }
  })
}
