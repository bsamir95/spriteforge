import { t } from './i18n.js'

let floating
export function openReferenceWindow(pickColor) {
  if (floating?.isConnected) {
    floating.querySelector('[data-ref=file]').focus()
    return
  }
  const panel = floating = document.createElement('aside')
  panel.id = 'floating-reference'
  panel.setAttribute('aria-labelledby', 'reference-title')
  panel.innerHTML = `
    <div class="row reference-heading">
      <h2 id="reference-title"></h2><span class="grow"></span>
      <button type="button" data-ref="move">✥</button>
      <button type="button" data-ref="pin" aria-pressed="false">🔒</button>
      <button type="button" data-ref="close">×</button>
    </div>
    <div class="reference-controls">
      <label><span data-ref-label="file"></span><input data-ref="file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"></label>
      <label><span data-ref-label="zoom"></span><input data-ref="zoom" type="range" min="10" max="400" value="100" step="5" disabled><output>100%</output></label>
    </div>
    <div class="reference-preview" hidden><canvas></canvas></div>
    <div class="row reference-sample" hidden>
      <label>X <input data-ref="x" type="number" min="0" step="1" value="0"></label>
      <label>Y <input data-ref="y" type="number" min="0" step="1" value="0"></label>
      <button type="button" data-ref="sample"></button>
    </div>
    <p class="reference-hint"></p><div class="reference-status" role="status"></div>`
  const ref = key => panel.querySelector('[data-ref=' + key + ']')
  const canvas = panel.querySelector('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  const viewport = panel.querySelector('.reference-preview')
  const sampleControls = panel.querySelector('.reference-sample')
  const state = panel.querySelector('.reference-status')
  const opener = document.activeElement
  let ready = false, pinned = false, dragging, serial = 0, positioned = false
  const trans = {
    move: 'Move reference window using pointer or arrow keys', pin: 'Pin reference window', close: 'Close reference window',
    file: 'Choose local reference image', zoom: 'Reference zoom', x: 'Color sample X', y: 'Color sample Y', sample: 'Sample foreground color',
  }
  panel.querySelector('h2').textContent = t('Reference image')
  panel.querySelector('.reference-hint').textContent = t('Reference only. This image is never saved or exported with your project.')
  for (const [key, value] of Object.entries(trans)) {
    const node = ref(key)
    node.setAttribute('aria-label', t(value))
    node.title = t(value)
    const label = panel.querySelector('[data-ref-label=' + key + ']')
    if (label) label.textContent = t(value)
  }
  ref('sample').textContent = t(trans.sample)
  canvas.setAttribute('aria-label', t('Click a reference pixel to sample its color'))
  function close() {
    ++serial
    window.removeEventListener('resize', onResize)
    panel.remove()
    if (opener?.isConnected) opener.focus()
    else document.querySelector('[data-do=referenceWindow]')?.focus()
  }
  function clampPosition(x, y) {
    const width = panel.offsetWidth, height = panel.offsetHeight
    panel.style.left = Math.max(4, Math.min(x, window.innerWidth - width - 4)) + 'px'
    panel.style.top = Math.max(4, Math.min(y, window.innerHeight - height - 4)) + 'px'
    panel.style.right = 'auto'
    positioned = true
  }
  function onResize() {
    if (!positioned) return
    const rect = panel.getBoundingClientRect()
    clampPosition(rect.left, rect.top)
  }
  function zoom() {
    const scale = Number(ref('zoom').value)
    panel.querySelector('output').value = scale + '%'
    const fit = Math.min(1, 300 / canvas.width)
    canvas.style.width = Math.max(1, Math.round(canvas.width * fit * scale / 100)) + 'px'
  }
  async function read() {
    const file = ref('file').files[0]
    if (!file) return
    ref('file').value = ''
    const version = ++serial
    let image
    try {
      if (file.size > 12000000) throw Error(t('Reference images must be under 12 MB.'))
      const header = new Uint8Array(await file.slice(0,12).arrayBuffer())
      const has = (at,...values)=>values.every((value,i)=>header[at+i]===value)
      if (!has(0,137,80,78,71,13,10,26,10) && !has(0,255,216,255) &&
          !has(0,71,73,70,56) && !has(0,66,77) && !(has(0,82,73,70,70)&&has(8,87,69,66,80)))
        throw Error(t('Choose a PNG, JPEG, WebP, GIF or BMP reference image.'))
      image = await createImageBitmap(file)
      if (version !== serial || !panel.isConnected) return
      if (!image.width || !image.height || image.width > 8192 || image.height > 8192 || image.width * image.height > 20000000)
        throw Error(t('Reference image is too large. Use at most 20 million pixels.'))
      canvas.width = image.width
      canvas.height = image.height
      context.drawImage(image, 0, 0)
      ref('x').max = image.width - 1
      ref('y').max = image.height - 1
      ref('x').value = ref('y').value = 0
      ref('zoom').value = 100
      ref('zoom').disabled = false
      ready = true
      viewport.hidden = sampleControls.hidden = false
      zoom()
      state.textContent = file.name
      onResize()
    } catch (error) {
      if (version === serial && panel.isConnected) state.textContent = error.message || t('Could not read reference image.')
    } finally { image?.close() }
  }
  function sample(x, y) {
    if (!ready || !Number.isInteger(x) || !Number.isInteger(y) || x<0 || y<0 || x>=canvas.width || y>=canvas.height) return
    const [r,g,b,a] = context.getImageData(x,y,1,1).data
    if (!a) { state.textContent = t('That pixel is transparent.'); return }
    const hex = '#' + [r,g,b].map(v => v.toString(16).padStart(2,'0')).join('')
    ref('x').value = x
    ref('y').value = y
    pickColor(hex)
    state.textContent = t('Foreground sampled: {color}', { color: hex })
  }
  ref('file').onchange = read
  ref('zoom').oninput = zoom
  canvas.onclick = event => {
    const r = canvas.getBoundingClientRect()
    sample(Math.floor((event.clientX-r.left)*canvas.width/r.width), Math.floor((event.clientY-r.top)*canvas.height/r.height))
  }
  ref('sample').onclick = () => sample(ref('x').valueAsNumber, ref('y').valueAsNumber)
  ref('close').onclick = close
  ref('pin').onclick = () => {
    pinned = !pinned
    ref('pin').setAttribute('aria-pressed', String(pinned))
    ref('move').disabled = pinned
    state.textContent = t(pinned ? 'Reference window pinned.' : 'Reference window unpinned.')
  }
  ref('move').onpointerdown = event => {
    if (pinned || event.button !== 0) return
    const r = panel.getBoundingClientRect()
    dragging = { id: event.pointerId, x: event.clientX-r.left, y: event.clientY-r.top }
    ref('move').setPointerCapture(event.pointerId)
  }
  ref('move').onpointermove = event => {
    if (dragging?.id === event.pointerId) clampPosition(event.clientX-dragging.x,event.clientY-dragging.y)
  }
  ref('move').onlostpointercapture = () => { dragging = undefined }
  ref('move').onpointerup = () => { dragging = undefined }
  ref('move').onkeydown = event => {
    if (pinned || !/^Arrow(Left|Right|Up|Down)$/.test(event.key)) return
    event.preventDefault()
    const r = panel.getBoundingClientRect()
    clampPosition(r.left + (event.key==='ArrowRight'?12:event.key==='ArrowLeft'?-12:0),
      r.top + (event.key==='ArrowDown'?12:event.key==='ArrowUp'?-12:0))
  }
  panel.onkeydown = event => {
    event.stopPropagation()
    if (event.key === 'Escape') close()
  }
  document.body.append(panel)
  window.addEventListener('resize',onResize)
  ref('file').focus()
}
