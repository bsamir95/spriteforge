export function openMeshPanel({ asset, layer, frame, run, save, t: translate }) {
  const binding = asset.skeleton.bindings.find(({ layerId }) => layerId === layer.id)
  const t = (text) => translate(text)
  const el = (tag, text) => {
    const node = document.createElement(tag)
    if (text) node.textContent = text
    return node
  }
  const dialog = el('dialog')
  dialog.style.cssText = 'width:min(580px,92vw); max-height:85vh; overflow:auto'
  const title = t('Layer mesh')
  dialog.setAttribute('aria-label', title)
  const select = el('select')
  for (const { id } of asset.skeleton.bones) if (id !== binding.boneId) select.append(new Option(id, id))
  if (binding.mesh) select.value = binding.mesh.boneId
  const bone = el('label', t('Secondary bone') + ' ')
  bone.append(select)
  const grid = el('fieldset')
  grid.append(el('legend', t('Mesh weights')))
  const inputs = el('div')
  inputs.style.cssText = 'display:grid;grid-template-columns:repeat(3,minmax(0,5em));gap:.45em'
  const vertical = [0, 0, 0, .5, .5, .5, 1, 1, 1]
  const horizontal = [0, .5, 1, 0, .5, 1, 0, .5, 1]
  const weights = (binding.mesh?.weights ?? vertical).map((value, i) => {
    const input = el('input')
    input.type = 'number'
    input.min = '0'
    input.max = '1'
    input.step = 'any'
    input.required = true
    input.value = value
    input.setAttribute('aria-label', t('Weight row {row}, column {column}').replace('{row}', Math.floor(i / 3) + 1).replace('{column}', i % 3 + 1))
    input.style.width = '100%'
    inputs.append(input)
    return input
  })
  const button = (text, fn) => {
    const node = el('button', t(text))
    node.type = 'button'
    node.onclick = fn
    return node
  }
  const setWeights = (values) => weights.forEach((node, i) => { node.value = values[i] })
  const footer = el('div'), work = el('section'), status = el('p')
  status.setAttribute('role', 'alert')
  const output = el('div')
  output.style.cssText = 'display:flex;flex-wrap:wrap;gap:.75em'
  const safe = async (fn) => {
    if (work.inert) return
    work.inert = true
    status.textContent = ''
    try { await fn() } catch (error) { status.textContent = error?.message ?? String(error) }
    finally { work.inert = false }
  }
  const read = () => {
    if (!weights.every((input) => input.reportValidity())) return null
    return { boneId: select.value, weights: weights.map((input) => input.valueAsNumber) }
  }
  const preview = () => {
    const mesh = read()
    if (!mesh) return
    return safe(async () => {
      const args = { assetId: asset.id, layerId: layer.id, index: frame }
      const images = await Promise.all([run(args), run({ ...args, mesh })])
      if (!dialog.open) return
      output.replaceChildren(...images.map((result, i) => {
        const figure = el('figure')
        figure.style.margin = '0'
        const label = t(i ? 'Proposed mesh' : 'Rigid comparison')
        const image = el('img')
        image.src = 'data:image/png;base64,' + result.data
        image.alt = label
        image.style.cssText = 'width:clamp(96px,22vw,160px);height:auto;image-rendering:pixelated;background:#343434'
        figure.append(image, el('figcaption', label))
        return figure
      }))
    })
  }
  const buttons = el('p')
  grid.append(inputs)
  buttons.append(button('Top to bottom', () => setWeights(vertical)), button('Left to right', () => setWeights(horizontal)),
    button('Reverse weights', () => {
      if (weights.every((input) => input.reportValidity())) setWeights(weights.map((input) => 1 - input.valueAsNumber))
    }))
  const commit = (mesh) => safe(async () => {
    await save(mesh)
    dialog.close()
  })
  footer.append(button('Preview this frame', preview), button('Save mesh', () => {
    const mesh = read()
    if (mesh) return commit(mesh)
  }))
  if (binding.mesh) footer.append(button('Return to rigid binding', () => commit(undefined)))
  work.append(bone, grid, buttons, footer, output)
  dialog.append(el('h2', title), el('p', layer.name + ' / ' + binding.boneId),
    el('p', t('Weights run across the original canvas. 0 follows the primary bone; 1 follows the secondary bone. Preview a frame where the two bones move differently.')),
    status, work, button('Close', () => dialog.close()))
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  document.body.append(dialog)
  dialog.showModal()
}
