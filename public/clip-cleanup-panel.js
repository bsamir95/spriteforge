import { t as translate } from './i18n.js'

export function openClipCleanup({ asset, api, change, t = translate }) {
  const make = (tag, text) => {
    const node = document.createElement(tag)
    if (text !== undefined) node.textContent = text
    return node
  }
  const dialog = make('dialog')
  const title = t('Batch trim and cleanup')
  dialog.setAttribute('aria-label', title)
  dialog.className = 'wide clip-cleanup'
  const controls = make('section'), buttons = make('p'), review = make('section')
  review.setAttribute('aria-live', 'polite')
  const status = make('p')
  status.setAttribute('role', 'alert')
  const select = make('select')
  for (const tag of new Set(asset.frames.map(({ tag }) => tag).filter((tag) => tag?.trim())))
    select.append(new Option(tag, tag))
  const number = (value,max) => {
    const node = make('input')
    Object.assign(node,{ type:'number', value,min:0,max,step:1,required:true })
    return node
  }
  const threshold = number(0,254), padding = number(0,64)
  const field = (title, input) => {
    const label = make('label', t(title) + ' ')
    label.className = 'control'
    label.append(input)
    return label
  }
  const button = (title, action) => {
    const node = make('button', t(title))
    node.type = 'button'
    node.onclick = action
    return node
  }
  let approved
  const clear = () => {
    approved = null
    commit.disabled = true
    status.textContent = ''
    review.replaceChildren()
  }
  const safe = async fn => {
    if (controls.inert) return
    controls.inert = true
    try { await fn() } catch(error) { status.textContent = t(error?.message ?? String(error)) }
    finally { controls.inert = false }
  }
  const preview = button('Preview cleanup', () => safe(async () => {
    clear()
    if (![threshold,padding].every(node => node.reportValidity())) return
    const args = { assetId:asset.id, tag:select.value, alphaThreshold:threshold.valueAsNumber, padding:padding.valueAsNumber }
    const { result, version } = await api('clip_cleanup.preview',args)
    if (!dialog.open) return
    const m = result.metadata
    const image = make('img')
    image.className = 'preview'
    image.alt = t('Before and after cleanup')
    image.src = 'data:image/png;base64,' + result.data
    review.append(make('p',t('Original frames above; cleaned frames below.')),
      image,
      make('p',t('{before} → {after} px · {count} drawings · {removed} faint pixels removed',
        { before:m.beforeSize.join(' × '), after:m.afterSize.join(' × '), count:m.uniqueFrames, removed:m.removedPixels })))
    if (m.blankFrames)
      review.append(make('p',t('{count} drawings are fully transparent and keep their timing.',{count:m.blankFrames})))
    if (m.paddingLimited)
      review.append(make('p',t('Padding stops at the original canvas edge.')))
    approved = { ...args, expectedVersion:version, acknowledgeRasterBake:true }
    commit.disabled = false
  }))
  const commit = button('Create cleaned clip copy', () => safe(async () => {
    if (!approved) return
    try { await change('clip_cleanup.create_copy', approved, true); dialog.close() }
    catch(error) { clear(); throw error }
  }))
  commit.className = 'primary'
  preview.className = 'outline'
  buttons.className = 'row actions'
  const close = button('Close', () => dialog.close())
  close.className = 'outline'
  const fields = make('div')
  fields.className = 'clip-cleanup-fields'
  fields.append(field('Animation clip', select), field('Alpha cleanup threshold', threshold), field('Padding (px)', padding))
  buttons.append(close, preview, commit)
  controls.append(fields, review, status, buttons)
  controls.addEventListener('input',clear)
  controls.addEventListener('change',clear)
  const header = make('div')
  header.className = 'row dh'
  header.append(make('h2', title))
  const content = make('div')
  content.className = 'content'
  status.className = 'danger'
  content.append(
    make('p',t('Trim the selected clip with one crop for every drawing. Alpha cleanup is off at 0; higher values remove faint pixels without changing the others.')),
    make('p',t('The copy uses one editable raster track. Layers and rig are baked into pixels; the original stays unchanged. Timing and gameplay coordinates are retained.')),
    controls)
  dialog.append(header, content)
  dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close() })
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog)
  preview.disabled = !select.options.length
  clear()
  dialog.showModal()
}
