import { t, errorText } from './i18n.js'

const roles = ['base', 'light', 'shade', 'accent', 'glass', 'ink', 'detail']
const xml = 'http://www.w3.org/2000/svg'
const pathParts = /[MLHVQCZ]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi
const number = v => String(Math.round(v * 1000) / 1000)
function translate(d, dx, dy) {
  let command = '', n = 0
  return (d.match(pathParts) ?? []).map(token => {
    if (/^[MLHVQCZ]$/.test(token)) { command = token; n = 0; return token }
    if (!command || command === 'Z' || !Number.isFinite(Number(token))) throw Error(t('Unsupported shape path.'))
    const offset = command === 'H' ? dx : command === 'V' ? dy : (n++ % 2) ? dy : dx
    return number(Number(token) + offset)
  }).join(' ')
}

function endpoint(d) {
  const tokens = d.match(pathParts) ?? []
  const lengths = { M:2, L:2, H:1, V:1, Q:4, C:6, Z:0 }
  let end
  for (let i = 0; i < tokens.length;) {
    const cmd = tokens[i++], count = lengths[cmd]
    if (count === undefined) break
    if (count > 1) end = i + count - 2
    i += count
  }
  return end === undefined ? null : { tokens, end, x: Number(tokens[end]), y: Number(tokens[end+1]) }
}
function reshape(d, dx, dy) {
  const joint = endpoint(d)
  if (!joint || (!dx && !dy)) return d
  joint.tokens[joint.end] = number(joint.x + dx)
  joint.tokens[joint.end+1] = number(joint.y + dy)
  return joint.tokens.join(' ')
}

export async function openStyleFamily({ asset, api, dialog, toast, refresh, download }) {
  const assetId = typeof asset === 'string' ? asset : asset?.id
  if (!assetId) return
  const { result: initial, version: initialVersion } = await api('style_family.inspect', { assetId })
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c])
  const label = value => escape(t(value))
  const btn = (cmd, text) => '<button type="button" data-family="' + cmd + '">' + label(text) + '</button>'
  dialog('Style Family', 'shapes',
    '<p>' + label('Move a shared shape once. Every style uses the updated shape.') + '</p>' +
    '<div class="family-edit-grid"><section><h3>' + label('Shared artwork') + '</h3><div id="family-editor"></div>' +
    '<label class="control">' + label('Layer and shape') + '<select id="family-path" aria-label="' + label('Layer and shape') + '"></select></label>' +
    '<label class="control">' + label('Color role') + '<select id="family-role" aria-label="' + label('Color role') + '">' +
      (initial.roles ?? roles).map(role => '<option value="' + role + '">' + label(role[0].toUpperCase() + role.slice(1)) + '</option>').join('') + '</select></label>' +
    '<p class="muted">' + label('Drag a shape or its round endpoint. Use arrow keys or enter pixel offsets.') + '</p>' +
    '<div class="row family-buttons"><label class="control">' + label('Horizontal offset') + '<input id="family-x" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Vertical offset') + '<input id="family-y" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Endpoint X offset') + '<input id="family-jx" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Endpoint Y offset') + '<input id="family-jy" type="number" step="1" value="0"></label>' +
    btn('apply', 'Apply shape edit') + btn('reset', 'Reset offsets') + '</div></section>' +
    '<section><h3>' + label('Style previews') + '</h3><div id="family-previews" class="family-previews"></div>' +
    '<div class="row family-buttons">' + btn('activate','Set active style') + (download ? btn('png','Download PNG') + btn('svg','Download SVG') : '') +
    '</div></section></div><p id="family-status" role="status"></p>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = selector => form.querySelector(selector)
  const ready = () => form.isConnected
  let familyVersion = initialVersion
  let model = initial, activeStyle = model.activeStyle, picked, drag, busy = false, generation = 0
  let svg, handle
  const shapes = () => model.layers.flatMap(layer => layer.paths.map(path => ({ ...path, layer: layer.name })))
  const shape = () => shapes().find(path => path.id === picked)
  const xy = () => [Number($('#family-x').value), Number($('#family-y').value)]
  const jxy = () => [Number($('#family-jx').value), Number($('#family-jy').value)]
  const geometry = () => translate(reshape(shape().d, ...jxy()), ...xy())
  const show = (selector, value) => { if (ready()) $(selector).textContent = value }
  function offsets(dx, dy) {
    $('#family-x').value = number(dx)
    $('#family-y').value = number(dy)
    transform()
  }
  function reset() {
    $('#family-jx').value = $('#family-jy').value = '0'
    offsets(0, 0)
  }
  function controls() {
    const [x, y] = xy(), [jx, jy] = jxy()
    for (const el of form.querySelectorAll('button[data-family],select,input')) el.disabled = busy
    $('[data-family=apply]').disabled = busy || !shape() || ![x,y,jx,jy].every(Number.isFinite) || (!x && !y && !jx && !jy && $('#family-role').value === shape().role)
    $('[data-family=activate]').disabled = busy || activeStyle === model.activeStyle
  }
  function transform() {
    const [x, y] = xy()
    for (const path of svg.querySelectorAll('path')) {
      const selected = path.dataset.shape === picked
      path.dataset.picked = selected ? 'true' : 'false'
      const own = shapes().find(entry => entry.id === path.dataset.shape)
      path.setAttribute('d', selected ? geometry() : own.d)
    }
    const joint = shape() && endpoint(geometry())
    handle.style.display = joint ? '' : 'none'
    if (joint) {
      handle.setAttribute('cx', joint.x)
      handle.setAttribute('cy', joint.y)
    }
    controls()
  }
  function pick(id) {
    if (picked !== id) { picked = id; $('#family-role').value = shape()?.role || 'base'; reset() }
    $('#family-path').value = picked
  }
  function buildEditor() {
    const items = shapes()
    if (!items.some(a => a.id === picked)) picked = items[0]?.id
    $('#family-path').replaceChildren(...items.map(a => new Option(a.layer + ' · ' + (a.role || a.id), a.id)))
    $('#family-path').value = picked || ''
    $('#family-role').value = shape()?.role || 'base'
    svg = document.createElementNS(xml, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + model.width + ' ' + model.height)
    svg.setAttribute('aria-label', t('Shared artwork'))
    svg.setAttribute('tabindex', '0')
    const tones = ['#78a4bf', '#a1aa76', '#d49572', '#b494c1', '#6ca8a3', '#9f8d74']
    model.layers.forEach((layer, i) => layer.paths.forEach((entry, j) => {
      const path = document.createElementNS(xml, 'path')
      path.setAttribute('d', entry.d)
      path.setAttribute('fill', tones[(i + j) % tones.length])
      path.dataset.shape = entry.id
      svg.append(path)
    }))
    handle = document.createElementNS(xml, 'circle')
    handle.dataset.joint = 'true'
    handle.setAttribute('r', Math.max(model.width, model.height) / 38)
    handle.setAttribute('aria-label', t('Reshape endpoint'))
    svg.append(handle)
    $('#family-editor').replaceChildren(svg)
    reset()
    function point(event) {
      const matrix = svg.getScreenCTM()
      if (!matrix) return
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    }
    svg.addEventListener('pointerdown', event => {
      const joint = event.target.dataset?.joint
      const id = joint ? picked : event.target.dataset?.shape
      if (!id || event.button !== 0 || busy) return
      event.preventDefault()
      pick(id)
      svg.focus()
      const start = point(event)
      if (!start) return
      drag = { start, id: event.pointerId, joint, origin: joint ? jxy() : xy() }
      svg.setPointerCapture(event.pointerId)
    })
    svg.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return
      const here = point(event)
      if (!here) return
      const next = [drag.origin[0] + Math.round(here.x-drag.start.x), drag.origin[1] + Math.round(here.y-drag.start.y)]
      if (drag.joint) {
        $('#family-jx').value = next[0]
        $('#family-jy').value = next[1]
        transform()
      } else offsets(...next)
    })
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
      svg.addEventListener(type, event => { if (drag?.id === event.pointerId) drag = undefined })
    svg.addEventListener('keydown', event => {
      if (busy || !shape() || !/^Arrow(Left|Right|Up|Down)$/.test(event.key)) return
      event.preventDefault()
      event.stopPropagation()
      const [x,y] = xy(), step = event.shiftKey ? 5 : 1
      offsets(x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0))
    })
  }

  function markStyles() {
    for (const button of form.querySelectorAll('[data-style]'))
      button.setAttribute('aria-pressed', button.dataset.style === activeStyle ? 'true' : 'false')
    controls()
  }
  async function previews() {
    const ticket = ++generation
    const root = $('#family-previews')
    root.replaceChildren()
    await Promise.all(model.styles.map(async style => {
      const button = document.createElement('button'), image = document.createElement('img')
      button.type = 'button'
      button.dataset.style = style.id
      button.setAttribute('aria-label', t(style.label ?? style.id))
      image.alt = ''
      button.append(image, document.createTextNode(t(style.label ?? style.id)))
      root.append(button)
      try {
        const { result } = await api('style_family.preview', { assetId, style: style.id })
        if (ready() && generation === ticket) image.src = 'data:image/png;base64,' + result.data
      } catch (error) {
        if (generation === ticket) show('#err', errorText(error))
      }
    }))
    if (ready() && generation === ticket) markStyles()
  }
  async function reload() {
    await refresh?.()
    const { result, version } = await api('style_family.inspect', { assetId })
    if (!ready()) return
    model = result
    familyVersion = version
    buildEditor()
    await previews()
  }
  form.addEventListener('submit', event => event.preventDefault())
  form.addEventListener('input', event => {
    if (['family-x','family-y','family-jx','family-jy'].includes(event.target.id)) transform()
  })
  $('#family-role').addEventListener('change', controls)
  $('#family-path').addEventListener('change', event => { pick(event.target.value); transform() })
  form.addEventListener('click', async event => {
    const button = event.target.closest('button')
    const cmd = button?.dataset.family
    if (busy || (!cmd && !button?.dataset.style)) return
    if (button.dataset.style) { activeStyle = button.dataset.style; markStyles(); return }
    if (cmd === 'reset') { reset(); return }
    show('#err', '')
    show('#family-status', '')
    busy = true
    controls()
    try {
      if (cmd === 'apply') {
        const current = shape()
        const role = $('#family-role').value
        if (!current) return
        const d = geometry()
        await api('style_family.edit', { assetId, expectedVersion: familyVersion, pathId: current.id,
          ...([...xy(), ...jxy()].some(Boolean) ? { d } : {}),
          ...(role !== current.role ? { role } : {}),
        }, true)
        await reload()
        show('#family-status', t('Shape updated in every style.'))
      } else if (cmd === 'activate') {
        await api('style_family.activate', { assetId, style: activeStyle, expectedVersion: familyVersion }, true)
        await reload()
        show('#family-status', t('Active style updated.'))
      } else if (download && ['png','svg'].includes(cmd)) {
        const { result } = await api('style_family.export', { assetId, style: activeStyle, format: cmd })
        if (ready()) download(result)
      }
    } catch (error) {
      if (error.code === 'CONFLICT') {
        try { await reload() } catch (refreshError) { show('#err', errorText(refreshError)); return }
        show('#err', t('This family changed in another editor. Review the current shapes and try again.'))
      } else show('#err', errorText(error))
    }
    finally { busy = false; if (ready()) controls() }
  })
  buildEditor()
  await previews()
}
