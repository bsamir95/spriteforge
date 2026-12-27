import { t, errorText } from './i18n.js'
import { openVariantOverlay } from './variant-overlay-panel.js'

const limit = 12
const options = [
  ['remap', 'Remap colors', [['mapping', 'Color pairs (from=to, comma-separated)', '#ff0000=#44aa88']]],
  ['normalize', 'Normalize palette', [['palette', 'Palette colors (comma-separated)', '#222222,#aabbcc,#ffffff']]],
  ['outline', 'Outline', [['color', 'Color', '#222222', 'color']]],
  ['shadow', 'Shadow', [['color', 'Color', '#222222', 'color'], ['dx', 'X offset', 1, 'number'], ['dy', 'Y offset', 1, 'number']]],
  ['margin', 'Margin', [['pixels', 'Pixels', 1, 'number']]],
  ['pivot', 'Pivot', [['x', 'Normalized X', 0.5, 'number'], ['y', 'Normalized Y', 1, 'number']]],
  ['resize', 'Resize', [['scale', 'Scale', 2, 'number']]],
  ['mirror', 'Mirror', [['axis', 'Axis (x or y)', 'x']]],
]
const toolPreview = 'workflow.kit_edit_preview'
const toolCommit = 'workflow.kit_edit_commit'

export function openKitEdit({ dialog, esc, api, change, action, download, project, s }) {
  let recipe = { version: 1, operations: [] }
  let accepted, lastOutputs, busy = false
  const label = key => esc(t(key))
  const button = (id, key) => '<button type="button" data-kit="' + id + '">' + label(key) + '</button>'
  dialog('Kit Edit', 'sliders-horizontal',
    '<p>' + label('Preview the same edits on up to 12 assets. Apply writes one undoable project revision.') + '</p>' + button('variant', 'Layered variant transfer') +
    '<details open><summary>' + label('Assets to edit') + '</summary><div class="kit-assets">' +
    project.assets.map(a => '<label class="toggle"><input type="checkbox" name="kitAsset" value="' + esc(a.id) + '">' + esc(a.name) + '</label>').join('') +
    '</div></details><p id="kit-count" role="status"></p>' +
    '<label class="control">' + label('Output mode') + '<select name="kitMode" aria-label="' + label('Output mode') + '"><option value="copy">' +
    label('Create edited copies (keep sources)') + '</option><option value="in-place">' +
    label('Replace one editable raster in place') + '</option></select></label>' +
    '<p class="muted">' + label('Only static sprites are supported. Copies are flat editable drafts. Duplicate protected assets before editing them.') + '</p>' +
    '<fieldset><legend>' + label('Recipe builder') + '</legend><div class="row"><label class="control">' + label('Operation') +
    '<select name="kitOperation" aria-label="' + label('Operation') + '">' + options.map(([value, key]) => '<option value="' + value + '">' + label(key) + '</option>').join('') +
    '</select></label>' + button('add', 'Add operation') + '</div><div id="kit-fields" class="kit-fields"></div><ol id="kit-operations"></ol></fieldset>' +
    '<details><summary>' + label('Recipe JSON') + '</summary><label class="control">' + label('Recipe JSON') +
    '<textarea name="kitJson" rows="7"></textarea></label><div class="row">' + button('load', 'Use recipe JSON') + button('save', 'Download recipe JSON') +
    '<label class="control">' + label('Open recipe file') + '<input type="file" name="kitFile" accept=".json,application/json"></label>' +
    '</div></details><div class="row kit-actions">' + button('preview', 'Preview edits') + button('apply', 'Apply edits') +
    button('undo', 'Undo project change') + button('export', 'Export selected pack') + '</div>' +
    '<p id="kit-status" role="status"></p><div id="kit-results"></div>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = selector => form.querySelector(selector)
  const kind = form.elements.kitOperation
  const json = form.elements.kitJson
  const boxes = [...form.querySelectorAll('[name=kitAsset]')]
  const selected = () => boxes.filter(b => b.checked).map(b => b.value)
  const showError = error => { if (form.isConnected) $('#err').textContent = errorText(error) }
  const status = (key, params) => { if (form.isConnected) $('#kit-status').textContent = t(key, params) }
  const sameProject = () => s.projectId === project.id
  const fresh = () => accepted?.pass && sameProject() && accepted.version === s.version
  function controls() {
    const count = selected().length
    $('#kit-count').textContent = t('Selected assets: {count}', { count })
    boxes.forEach(box => { box.disabled = busy || (!box.checked && count >= limit) })
    $('[data-kit=preview]').disabled = busy || !count || !recipe.operations.length
    $('[data-kit=apply]').disabled = busy || !fresh()
    $('[data-kit=export]').disabled = busy || !(lastOutputs?.length || count)
    $('[data-kit=export]').textContent = t(lastOutputs?.length ? 'Export edited pack' : 'Export selected pack')
    $('[data-kit=undo]').disabled = busy || !s.p.undo
    for (const el of form.querySelectorAll('[data-kit=add], [data-kit=load], [data-kit=save], [data-kit-remove], [name=kitOperation], [name=kitMode], [name=kitJson], [name=kitFile], #kit-fields input'))
      el.disabled = busy
  }
  function invalidate() {
    accepted = undefined
    $('#kit-results').replaceChildren()
    $('#err').textContent = ''
    status('')
    controls()
  }
  const operation = () => options.find(([key]) => key === kind.value)
  function fields() {
    $('#kit-fields').innerHTML = operation()[2].map(([name, key, value, type = 'text']) =>
      '<label class="control">' + label(key) + '<input name="' + name + '" type="' + type +
      '"' + (type === 'number' ? ' step="any"' : '') + ' value="' + esc(value) + '"></label>').join('')
  }
  function updateRecipe() {
    json.value = JSON.stringify(recipe, null, 2)
    $('#kit-operations').innerHTML = recipe.operations.map((op, i) => {
      const name = options.find(([key]) => key === op?.type)?.[1] || 'Unknown operation'
      return '<li><strong>' + label(name) + '</strong> <code>' +
        esc(JSON.stringify(op)) + '</code> <button type="button" data-kit-remove="' + i + '">' + label('Remove') + '</button></li>'
    }).join('')
    invalidate()
  }
  function addOperation() {
    if (recipe.operations.length >= 16) throw Error(t('Choose at most 16 operations.'))
    const [type, , descriptors] = operation()
    const op = { type }
    for (const [name, , , inputType] of descriptors) {
      const raw = form.elements[name].value.trim()
      if (!raw) throw Error(t('Fill in all operation fields.'))
      op[name] = inputType === 'number' ? Number(raw) : raw
    }
    if (op.palette) op.palette = op.palette.split(',').map(v => v.trim())
    if (op.mapping) op.mapping = op.mapping.split(',').map(pair => {
      const [from, to, extra] = pair.split('=').map(v => v.trim())
      if (!from || !to || extra !== undefined) throw Error(t('Enter color pairs as from=to.'))
      return { from, to }
    })
    recipe = { ...recipe, operations: [...recipe.operations, op] }
    updateRecipe()
  }
  function render(items) {
    $('#kit-results').innerHTML = items.map(item => {
      const picture = (key, image) => !image?.data ? '' : '<figure><figcaption>' + label(key) + ' · ' + esc(image.width) +
        ' × ' + esc(image.height) +
        (image.metadata?.pivot ? ' · ' + label('Pivot') + ' (' + esc(image.metadata.pivot.map(n => +n.toFixed(2)).join(', ')) + ')' : '') +
        '</figcaption><img alt="' + label(key) + '" src="data:image/png;base64,' + esc(image.data) + '"></figure>'
      return '<article><h3>' + esc(item.name) + '</h3><div class="kit-pictures">' +
        picture('Before', item.before) + picture('After', item.after) + '</div><p>' +
        label(item.qa.pass ? 'QA passed' : 'QA failed') + '</p>' +
        ((item.qa.issues?.length || item.qa.warnings?.length) ? '<ul>' + [...(item.qa.issues || []), ...(item.qa.warnings || [])].map(issue => '<li>' +
          esc(typeof issue === 'string' ? issue : issue.message || issue.code || JSON.stringify(issue)) + '</li>').join('') + '</ul>' : '') + '</article>'
    }).join('')
  }
  function fileRecipe() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(recipe, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'spriteforge-kit-edit.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  function loadRecipe(text) {
    let parsed
    try { parsed = JSON.parse(text) } catch { throw Error(t('Invalid recipe JSON.')) }
    if (parsed?.version !== 1 || !Array.isArray(parsed.operations) || parsed.operations.length > 16)
      throw Error(t('Invalid recipe JSON.'))
    recipe = parsed
    updateRecipe()
  }
  form.addEventListener('change', async event => {
    if (event.target === kind) fields()
    if (event.target.name === 'kitAsset' || event.target.name === 'kitMode') { lastOutputs = undefined; invalidate() }
    if (event.target.name === 'kitFile' && event.target.files[0]) {
      try {
        const file = event.target.files[0]
        if (file.size > 128000) throw Error(t('Invalid recipe JSON.'))
        const text = await file.text()
        if (!form.isConnected || event.target.files[0] !== file) return
        loadRecipe(text)
      } catch (error) { showError(error) }
    }
  })
  json.addEventListener('input', invalidate)
  form.addEventListener('click', async event => {
    const target = event.target.closest('button')
    if (!target || busy) return
    const key = target.dataset.kit
    if (!key && target.dataset.kitRemove === undefined) return
    $('#err').textContent = ''
    try {
      if (target.dataset.kitRemove !== undefined) {
        recipe.operations.splice(Number(target.dataset.kitRemove), 1)
        updateRecipe()
        return
      }
      if (key === 'variant') return openVariantOverlay({dialog,esc,api,change,project,s,back:()=>openKitEdit({dialog,esc,api,change,action,download,project,s})})
      if (key === 'add') return addOperation()
      if (key === 'save') return fileRecipe()
      if (key === 'load') return loadRecipe(json.value)
      if (!sameProject()) throw Error(t('Project changed'))
      if (json.value !== JSON.stringify(recipe, null, 2) && key === 'preview')
        throw Error(t('Use recipe JSON before previewing.'))
      busy = true
      controls()
      if (key === 'preview') {
        invalidate()
        status('Rendering…')
        const version = s.version
        const args = { assetIds: selected(), recipe, mode: form.elements.kitMode.value, expectedVersion: version }
        const { result } = await api(toolPreview, args)
        if (!form.isConnected || !sameProject()) return
        accepted = { ...args, version, pass: result.pass, previewToken: result.previewToken }
        render(result.items)
        status(fresh() ? 'Preview passed. Apply when ready.' : 'Preview cannot be applied. Review QA and preview again.')
      } else if (key === 'apply') {
        if (!fresh()) throw Error(t('Preview again before applying.'))
        const { assetIds, recipe, mode, expectedVersion, previewToken } = accepted
        const result = await change(toolCommit, { assetIds, recipe, mode, expectedVersion, previewToken })
        if (!form.isConnected) return
        accepted = undefined
        lastOutputs = result.assetIds
        status('Applied edits to {count} assets.', { count: result.items?.length ?? assetIds.length })
      } else if (key === 'undo') {
        await action('undo')
        if (!form.isConnected) return
        lastOutputs = undefined
        invalidate()
        status('Undid last project change.')
      } else if (key === 'export') {
        const { result } = await api('export.reusable_pack', { assetIds: lastOutputs?.length ? lastOutputs : selected() })
        download(result)
      }
    } catch (error) {
      showError(error)
      if (key === 'apply' || key === 'preview') {
        accepted = undefined
        status('')
      }
    } finally { busy = false; if (form.isConnected) controls() }
  })
  fields()
  updateRecipe()
}
