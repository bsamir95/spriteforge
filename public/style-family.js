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

function pathNodes(d) {
  const tokens = d.match(pathParts) ?? []
  const lengths = { M:2, L:2, H:1, V:1, Q:4, C:6, Z:0 }
  const commands = [], nodes = []
  let x = 0, y = 0, start = [0,0]
  for (let i = 0; i < tokens.length;) {
    const cmd = tokens[i++], count = lengths[cmd]
    if (count === undefined) break
    const args = tokens.slice(i, i += count).map(Number), points = []
    const add = (px, py, control = false) => {
      const node = { id: String(nodes.length), x: px, y: py, control, cmd }
      nodes.push(node)
      points.push(node)
    }
    if (cmd === 'Z') [x,y] = start
    else {
      if (cmd === 'H') x = args[0]
      else if (cmd === 'V') y = args[0]
      else {
        for (let a = 0; a < count - 2; a += 2) add(args[a], args[a+1], true)
        ;[x,y] = args.slice(-2)
      }
      add(x,y)
      if (cmd === 'M') start = [x,y]
    }
    commands.push({ cmd, points })
  }
  return { commands, nodes }
}
function reshape(d, moves) {
  if (!moves.size) return d
  let x = 0, y = 0, start = [0,0]
  return pathNodes(d).commands.map(({ cmd, points }) => {
    if (cmd === 'Z') { [x,y] = start; return 'Z' }
    const coords = points.map(p => {
      const [dx,dy] = moves.get(p.id) ?? [0,0]
      return [Number(number(p.x + dx)), Number(number(p.y + dy))]
    })
    const [nx,ny] = coords.at(-1)
    let result
    if (cmd === 'H' && ny === y) result = 'H ' + number(nx)
    else if (cmd === 'V' && nx === x) result = 'V ' + number(ny)
    else result = (cmd === 'H' || cmd === 'V' ? 'L' : cmd) + ' ' + coords.flat().map(number).join(' ')
    ;[x,y] = [nx,ny]
    if (cmd === 'M') start = [x,y]
    return result
  }).join(' ')
}

function topologyInfo(d, selectedNode) {
  const { commands } = pathNodes(d)
  const index = commands.findIndex(c => c.points.at(-1)?.id === selectedNode)
  if (index < 1 || commands[index].cmd === 'M') return {}
  let from = index - 1, to = index + 1
  while (from >= 0 && commands[from].cmd !== 'M') from--
  while (to < commands.length && !['M','Z'].includes(commands[to].cmd)) to++
  if (from < 0 || !commands[index-1].points.length) return {}
  const closed = commands[to]?.cmd === 'Z'
  return { commands, index, remove: to - from - 1 > (closed ? 2 : 1) }
}
function topologyEdit(d, selectedNode, insert) {
  const {commands,index,remove} = topologyInfo(d, selectedNode)
  if (!commands || (!insert && !remove)) return
  let nextNode = commands[index-1].points.at(-1).id
  if (!insert) commands.splice(index,1)
  else {
    const {cmd,points} = commands[index]
    const start = commands[index-1].points.at(-1)
    const mean = (a,b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2})
    const trunk = [start,...points], left = [], right = []
    while (trunk.length > 1) {
      left.push(trunk[0])
      right.unshift(trunk.at(-1))
      const level = trunk.slice(1).map((b,i) => mean(trunk[i],b))
      trunk.splice(0,trunk.length,...level)
    }
    left.push(trunk[0])
    commands.splice(index,1,{cmd,points:left.slice(1)},{cmd,points:right})
    nextNode = String(commands.slice(0,index+1).reduce((n,c)=>n+c.points.length,0)-1)
  }
  let x = 0, y = 0, start = [0,0]
  const path = commands.map(({cmd,points}) => {
    if (cmd === 'Z') { [x,y] = start; return 'Z' }
    const coords = points.map(p => [Number(number(p.x)),Number(number(p.y))])
    const [nx,ny] = coords.at(-1)
    const op = cmd === 'H' && ny === y ? 'H' : cmd === 'V' && nx === x ? 'V' : ['H','V'].includes(cmd) ? 'L' : cmd
    ;[x,y] = [nx,ny]
    if (cmd === 'M') start = [x,y]
    const args = op === 'H' ? [nx] : op === 'V' ? [ny] : coords.flat()
    return op + ' ' + args.map(number).join(' ')
  }).join(' ')
  if (path.length > 2048 || (path.match(pathParts) ?? []).length > 525) throw Error(t('The path is too complex to insert another anchor.'))
  return { path, nextNode }
}

export async function openStyleFamily({ asset, api, dialog, toast, refresh, download, openRasterCopy, openFinish, initialStyle }) {
  const assetId = typeof asset === 'string' ? asset : asset?.id
  if (!assetId) return
  const { result: initial, version: initialVersion } = await api('style_family.inspect', { assetId })
  const escape = value => String(value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[c])
  const label = value => escape(t(value))
  const btn = (cmd, text) => '<button type="button" data-family="' + cmd + '">' + label(text) + '</button>'
  dialog('Style Family', 'shapes',
    '<p>' + label('Move a shared shape once. Every style uses the updated shape.') + '</p>' +
    '<div class="family-edit-grid"><section><h3>' + label('Shared artwork') + '</h3><div id="family-editor"></div>' +
    (initial.layers.some(l=>l.effects||l.paths.some(p=>p.effects||p.gradient))?'<p class="muted">'+label('The editing canvas shows geometry. Check the style previews for rendered effects.')+'</p>':'') +
    '<label class="control">' + label('Layer and shape') + '<select id="family-path" aria-label="' + label('Layer and shape') + '"></select></label>' +
    '<label class="control">' + label('Color role') + '<select id="family-role" aria-label="' + label('Color role') + '">' +
      (initial.roles ?? roles).map(role => '<option value="' + role + '">' + label(role[0].toUpperCase() + role.slice(1)) + '</option>').join('') + '</select></label>' +
    '<p class="muted">' + label('Select or drag any endpoint or curve handle. Arrow keys move the selected node; click the shape to move it as a whole.') + '</p>' +
    '<label class="control">' + label('Path node') + '<select id="family-node" aria-label="' + label('Path node') + '"></select></label>' +
    '<div class="row family-buttons"><label class="control">' + label('Horizontal offset') + '<input id="family-x" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Vertical offset') + '<input id="family-y" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Endpoint X offset') + '<input id="family-jx" type="number" step="1" value="0"></label>' +
    '<label class="control">' + label('Endpoint Y offset') + '<input id="family-jy" type="number" step="1" value="0"></label>' +
    btn('insertAnchor', 'Insert midpoint anchor') + btn('removeAnchor', 'Remove selected anchor') + btn('apply', 'Apply shape edit') + btn('reset', 'Discard shape changes') + '</div></section>' +
    '<section><h3>' + label('Style previews') + '</h3><div id="family-previews" class="family-previews"></div>' +
    '<div class="row family-buttons">' + btn('activate','Set active style') + btn('upgrade','Upgrade style rendering') + (download ? btn('png','Download PNG') + btn('svg','Download SVG') + btn('pack','Download all styles') : '') +
    '</div>' + (openFinish ? '<div class="row family-buttons">' + btn('finish','Edit this asset’s style finish') + '</div>' : '') +
    (openRasterCopy ? '<div class="row family-buttons">' + btn('rasterCopy','Open editable raster copy') + '</div>' +
      '<p class="muted">' + label('Paint or animate the selected style in a separate copy. It keeps the layers but does not follow changes to the linked styles.') + '</p>' : '') +
    '</section></div><p id="family-status" role="status"></p>',
    undefined, undefined, true)
  const form = document.querySelector('#dialog-title').closest('form')
  const $ = selector => form.querySelector(selector)
  const ready = () => form.isConnected
  let familyVersion = initialVersion
  let model = initial, activeStyle = initialStyle??model.activeStyle, picked, drag, busy = false, generation = 0
  let svg, handles, selectedNode, drawnShape, dragFrame, pendingDrag
  const plotted = new Map()
  const moves = new Map()
  let topology
  const shapes = () => model.layers.flatMap(layer => layer.paths.map(path => ({ ...path, layer: layer.name })))
  const shape = () => shapes().find(path => path.id === picked)
  const xy = () => [Number($('#family-x').value), Number($('#family-y').value)]
  const jxy = () => [Number($('#family-jx').value), Number($('#family-jy').value)]
  const draftPath = () => topology ?? shape()?.d
  const geometry = () => translate(reshape(draftPath(), moves), ...xy())
  const show = (selector, value) => { if (ready()) $(selector).textContent = value }
  function offsets(dx, dy) {
    $('#family-x').value = number(dx)
    $('#family-y').value = number(dy)
    transform()
  }
  function reset() {
    moves.clear()
    syncNode()
    offsets(0, 0)
  }
  function pending() {
    return !!shape() && (topology !== undefined || xy().some(Boolean) || moves.size > 0 || $('#family-role').value !== shape().role)
  }
  function controls() {
    const [x, y] = xy(), [jx, jy] = jxy()
    for (const el of form.querySelectorAll('button[data-family],select,input')) el.disabled = busy
    $('[data-family=apply]').disabled = busy || !shape() || ![x,y,jx,jy].every(Number.isFinite) || !pending()
    for (const id of ['family-jx','family-jy']) $('#' + id).disabled = busy || selectedNode === undefined
    const segment = shape() && topologyInfo(draftPath(), selectedNode)
    $('[data-family=insertAnchor]').disabled = busy || !segment?.commands
    $('[data-family=removeAnchor]').disabled = busy || !segment?.remove
    $('[data-family=upgrade]').hidden = !(model.rendererRevision < model.latestRendererRevision)
    $('[data-family=activate]').disabled = busy || pending() || activeStyle === model.activeStyle
    $('[data-family=upgrade]').disabled = busy || pending()
    for (const cmd of ['png','svg','pack','rasterCopy','finish']) {
      const button = $(`[data-family=${cmd}]`)
      if (button) button.disabled = busy || pending()
    }
  }
  function syncNode() {
    const [x,y] = moves.get(selectedNode) ?? [0,0]
    $('#family-node').value = selectedNode ?? ''
    $('#family-jx').value = x
    $('#family-jy').value = y
  }
  function selectNode(id) {
    selectedNode = id || undefined
    syncNode()
    transform()
  }
  function chooseNodes() {
    const options = shape() ? pathNodes(draftPath()).nodes : []
    const choose = $('#family-node')
    choose.replaceChildren(new Option(t('Whole shape'), ''), ...options.map((node, i) =>
      new Option(t(node.control ? 'Curve handle {number} ({command})' : 'Endpoint {number} ({command})',
        { number: i + 1, command: node.cmd }), node.id)))
    selectedNode = undefined
    syncNode()
  }
  function moveNode(dx, dy) {
    if (selectedNode === undefined || ![dx,dy].every(Number.isFinite)) return
    if (dx || dy) moves.set(selectedNode, [dx,dy])
    else moves.delete(selectedNode)
    syncNode()
    transform()
  }
  function transform() {
    const current = shape()
    const d = current ? geometry() : ''
    if (drawnShape !== picked && plotted.has(drawnShape)) {
      const { element, d } = plotted.get(drawnShape)
      element.dataset.picked = 'false'
      element.setAttribute('d', d)
    }
    if (picked && plotted.has(picked)) {
      const { element } = plotted.get(picked)
      if (drawnShape !== picked) element.dataset.picked = 'true'
      if (element.getAttribute('d') !== d) element.setAttribute('d', d)
    }
    drawnShape = picked
    const parsed = current ? pathNodes(d) : { commands: [], nodes: [] }
    const lines = []
    let previous, start
    for (const {cmd, points} of parsed.commands) {
      if (cmd === 'Z') { previous = start; continue }
      if (cmd === 'M') start = points[0]
      const end = points.at(-1)
      if ((cmd === 'Q' || cmd === 'C') && previous) {
        const anchors = cmd === 'Q' ? [[previous,points[0]],[points[0],end]] : [[previous,points[0]],[points[1],end]]
        for (const [a,b] of anchors) {
          const line = document.createElementNS(xml, 'line')
          for (const [key,val] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y})) line.setAttribute(key,val)
          lines.push(line)
        }
      }
      previous = end
    }
    handles.replaceChildren(...lines, ...parsed.nodes.map(point => {
      const node = document.createElementNS(xml, point.control ? 'rect' : 'circle')
      const size = Math.max(1, Math.max(model.width, model.height) / 55)
      node.dataset.joint = point.id
      node.dataset.selected = String(point.id === selectedNode)
      node.dataset.control = String(point.control)
      if (point.control) {
        node.setAttribute('x', point.x-size); node.setAttribute('y', point.y-size)
        node.setAttribute('width', size*2); node.setAttribute('height', size*2)
      } else {
        node.setAttribute('cx', point.x); node.setAttribute('cy', point.y); node.setAttribute('r', size)
      }
      return node
    }))
    controls()
  }
  function pick(id) {
    if (picked !== id && pending()) {
      $('#family-path').value = picked
      show('#family-status', t('Apply or discard the current shape changes first.'))
      return false
    }
    if (picked !== id) { picked = id; $('#family-role').value = shape()?.role || 'base'; chooseNodes(); reset() }
    $('#family-path').value = picked
    return true
  }
  function buildEditor() {
    topology = undefined
    const items = shapes()
    if (!items.some(a => a.id === picked)) picked = items[0]?.id
    $('#family-path').replaceChildren(...items.map(a => new Option(a.layer + ' · ' + (a.role || a.id), a.id)))
    $('#family-path').value = picked || ''
    $('#family-role').value = shape()?.role || 'base'
    plotted.clear()
    drawnShape = undefined
    svg = document.createElementNS(xml, 'svg')
    svg.setAttribute('viewBox', '0 0 ' + model.width + ' ' + model.height)
    svg.setAttribute('aria-label', t('Shared artwork'))
    svg.setAttribute('tabindex', '0')
    const tones = ['#78a4bf', '#a1aa76', '#d49572', '#b494c1', '#6ca8a3', '#9f8d74']
    model.layers.forEach((layer, i) => layer.paths.forEach((entry, j) => {
      const path = document.createElementNS(xml, 'path')
      path.setAttribute('d', entry.d)
      const tone = tones[(i + j) % tones.length]
      const isStroke = ['ink','detail'].includes(entry.role)
      path.setAttribute('fill', isStroke ? 'none' : tone)
      if (entry.fillRule === 'evenodd') path.setAttribute('fill-rule', 'evenodd')
      if (isStroke) { path.classList.add('family-stroke-shape'); path.style.setProperty('--shape-ink',tone) }
      path.dataset.shape = entry.id
      plotted.set(entry.id, { element: path, d: entry.d })
      svg.append(path)
    }))
    handles = document.createElementNS(xml, 'g')
    handles.classList.add('family-nodes')
    svg.append(handles)
    $('#family-editor').replaceChildren(svg)
    chooseNodes()
    reset()
    function point(event) {
      const matrix = svg.getScreenCTM()
      if (!matrix) return
      return new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
    }
    svg.addEventListener('pointerdown', event => {
      const joint = event.target.dataset?.joint
      const isJoint = joint !== undefined
      const id = isJoint ? picked : event.target.dataset?.shape
      if (!id || event.button !== 0 || busy) return
      event.preventDefault()
      if (!pick(id)) return
      selectNode(isJoint ? joint : '')
      svg.focus()
      const start = point(event)
      if (!start) return
      drag = { start, id: event.pointerId, joint: isJoint, origin: isJoint ? jxy() : xy() }
      svg.setPointerCapture(event.pointerId)
    })
    function flushDrag() {
      dragFrame = undefined
      const next = pendingDrag
      pendingDrag = undefined
      if (!next || !drag || !ready()) return
      if (drag.joint) moveNode(...next)
      else offsets(...next)
    }
    svg.addEventListener('pointermove', event => {
      if (drag?.id !== event.pointerId) return
      const here = point(event)
      if (!here) return
      pendingDrag = [drag.origin[0] + Math.round(here.x-drag.start.x), drag.origin[1] + Math.round(here.y-drag.start.y)]
      if (dragFrame === undefined) dragFrame = requestAnimationFrame(flushDrag)
    })
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
      svg.addEventListener(type, event => {
        if (drag?.id !== event.pointerId) return
        if (dragFrame !== undefined) cancelAnimationFrame(dragFrame)
        flushDrag()
        drag = undefined
      })
    svg.addEventListener('keydown', event => {
      if (busy || !shape() || !/^Arrow(Left|Right|Up|Down)$/.test(event.key)) return
      event.preventDefault()
      event.stopPropagation()
      const editNode = selectedNode !== undefined
      const [x,y] = editNode ? jxy() : xy(), step = event.shiftKey ? 5 : 1
      ;(editNode ? moveNode : offsets)(x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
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
    const images = new Map()
    for (const style of model.styles) {
      const button = document.createElement('button'), image = document.createElement('img')
      button.type = 'button'
      button.dataset.style = style.id
      button.setAttribute('aria-label', t(style.label ?? style.id))
      image.alt = ''
      button.append(image, document.createTextNode(t(style.label ?? style.id)))
      root.append(button)
      images.set(style.id, image)
    }
    try {
      const { result } = await api('style_family.previews', { assetId })
      if (!ready() || generation !== ticket) return
      for (const item of result.items) {
        const image = images.get(item.style)
        if (image) image.src = 'data:image/png;base64,' + item.data
      }
    } catch (error) {
      if (generation === ticket) show('#err', errorText(error))
    }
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
    if (['family-jx','family-jy'].includes(event.target.id)) moveNode(...jxy())
    if (['family-x','family-y'].includes(event.target.id)) transform()
  })
  $('#family-node').addEventListener('change', event => selectNode(event.target.value))
  $('#family-role').addEventListener('change', controls)
  $('#family-path').addEventListener('change', event => { pick(event.target.value); transform() })
  form.addEventListener('click', async event => {
    const button = event.target.closest('button')
    const cmd = button?.dataset.family
    if (busy || (!cmd && !button?.dataset.style)) return
    if (button.dataset.style) { activeStyle = button.dataset.style; markStyles(); return }
    if (cmd === 'reset') { topology = undefined; chooseNodes(); $('#family-role').value = shape()?.role || 'base'; reset(); show('#family-status', ''); return }
    show('#err', '')
    show('#family-status', '')
    busy = true
    controls()
    try {
      if (cmd === 'insertAnchor' || cmd === 'removeAnchor') {
        const next = topologyEdit(geometry(), selectedNode, cmd === 'insertAnchor')
        if (!next) return
        topology = next.path
        chooseNodes()
        reset()
        selectNode(next.nextNode)
        show('#family-status', t('Anchor changes staged. Apply to update every style.'))
      } else if (cmd === 'apply') {
        const current = shape()
        const role = $('#family-role').value
        if (!current) return
        const d = geometry()
        await api('style_family.edit', { assetId, expectedVersion: familyVersion, pathId: current.id,
          ...((topology !== undefined || xy().some(Boolean) || moves.size) ? { d } : {}),
          ...(role !== current.role ? { role } : {}),
        }, true)
        await reload()
        show('#family-status', t('Shape updated in every style.'))
      } else if (cmd === 'activate') {
        await api('style_family.activate', { assetId, style: activeStyle, expectedVersion: familyVersion }, true)
        await reload()
        show('#family-status', t('Active style updated.'))
      } else if (cmd === 'upgrade') {
        await api('style_family.upgrade', { assetId, expectedVersion: familyVersion }, true)
        await reload()
        show('#family-status', t('Style rendering upgraded.'))
      } else if (openFinish && cmd === 'finish') {
        await openFinish(assetId,activeStyle)
      } else if (openRasterCopy && cmd === 'rasterCopy') {
        const { result } = await api('style_family.fork_raster', { assetId, style: activeStyle, expectedVersion: familyVersion }, true)
        await openRasterCopy(result.assetId)
      } else if (download && cmd === 'pack') {
        const { result } = await api('style_family.pack', { assetId })
        if (ready()) download(result)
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
