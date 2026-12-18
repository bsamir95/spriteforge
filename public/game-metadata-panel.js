export async function openGameMetadataPanel({ assetId, index, run, changed, t = (key) => key }) {
  const strings = {
    title: 'Gameplay metadata', hint: 'Top-left canvas coordinates in pixels. Bone sockets use a local offset.',
    hitboxes: 'Hitboxes', hurtboxes: 'Hurtboxes', sockets: 'Sockets', add: 'Add', remove: 'Remove',
    save: 'Save frame boxes', close: 'Close', name: 'Name', x: 'X', y: 'Y', width: 'Width', height: 'Height',
    bone: 'Bone', canvas: 'Canvas', saveSocket: 'Save socket', socketPositions: 'Resolved frame positions',
  }
  const label = (key) => {
    const full = 'gameMetadata.' + key
    const translated = t(full)
    return translated && translated !== full ? translated : strings[key]
  }
  const create = (tag, value) => {
    const node = document.createElement(tag)
    if (value != null) node.textContent = value
    return node
  }
  const dialog = create('dialog')
  const body = create('section')
  const error = create('p')
  const title = create('h2', label('title') + ' · ' + (index + 1))
  dialog.setAttribute('aria-label', title.textContent)
  error.setAttribute('role', 'alert')
  dialog.style.width = 'min(760px, 90vw)'
  dialog.style.maxHeight = '85vh'
  dialog.append(title, create('p', label('hint')), error, body)
  const button = (key, fn) => {
    const b = create('button', label(key))
    b.type = 'button'
    b.onclick = fn
    return b
  }
  dialog.append(button('close', () => dialog.close()))
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  document.body.append(dialog)
  dialog.showModal()
  const safe = async (fn) => {
    if (body.inert) return
    body.inert = true
    error.textContent = ''
    try { await fn() } catch (err) { error.textContent = String(err?.message ?? err) }
    finally { body.inert = false }
  }
  const input = (key, val, type = 'number') => {
    const node = create('input')
    node.type = type
    node.required = true
    if (type === 'number') { node.step = 'any'; node.style.width = '5em' }
    node.value = val ?? ''
    const field = create('label', label(key) + ' ')
    field.append(node)
    return { node, field }
  }
  const section = (key) => {
    const details = create('fieldset')
    details.append(create('legend', label(key)))
    return details
  }
  await safe(async () => {
    const data = await run('game.inspect', { assetId, index })
    if (!dialog.open) return
    const groups = {}
    for (const key of ['hitboxes', 'hurtboxes']) {
      const group = section(key)
      const rows = new Set()
      groups[key] = rows
      const add = (box = {}) => {
        const row = create('div')
        row.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4em;margin:.3em 0'
        const inputs = Object.fromEntries(['name', 'x', 'y', 'width', 'height'].map((k) => [k, input(k, box[k] ?? (k === 'name' ? '' : k === 'x' || k === 'y' ? 0 : 1), k === 'name' ? 'text' : 'number')]))
        const read = () => Object.fromEntries(Object.entries(inputs).map(([k, { node }]) => {
          if (!node.reportValidity()) throw Error(node.validationMessage)
          return [k, k === 'name' ? node.value.trim() : node.valueAsNumber]
        }))
        rows.add(read)
        row.append(...Object.values(inputs).map(({ field }) => field), button('remove', () => { rows.delete(read); row.remove() }))
        group.insertBefore(row, plus)
      }
      const plus = button('add', () => add())
      group.append(plus)
      for (const box of data[key] ?? []) add(box)
      body.append(group)
    }
    body.append(button('save', () => safe(async () => {
      const hitboxes = [...groups.hitboxes].map((read) => read())
      const hurtboxes = [...groups.hurtboxes].map((read) => read())
      await run('game.frame_boxes', { assetId, index, hitboxes, hurtboxes })
      await changed?.()
    })))
    const sockets = section('sockets')
    body.append(sockets)
    const renderSockets = (result) => {
      sockets.replaceChildren(create('legend', label('sockets')))
      const form = (socket = {}) => {
        const row = create('div')
        row.style.cssText = 'display:flex;flex-wrap:wrap;gap:.4em;margin:.3em 0'
        const name = input('name', socket.name, 'text')
        name.node.readOnly = Boolean(socket.name)
        const x = input('x', socket.point?.[0] ?? 0)
        const y = input('y', socket.point?.[1] ?? 0)
        const bone = create('select')
        bone.setAttribute('aria-label', label('bone'))
        bone.append(new Option(label('canvas'), ''))
        for (const id of result.boneIds ?? []) bone.append(new Option(id, id))
        bone.value = socket.boneId ?? ''
        const boneLabel = create('label', label('bone') + ' ')
        boneLabel.append(bone)
        const mutate = (remove) => safe(async () => {
          if (!remove && ![name.node, x.node, y.node].every((n) => n.reportValidity())) return
          const args = { assetId, name: name.node.value.trim() }
          if (!remove) {
            args.point = [x.node.valueAsNumber, y.node.valueAsNumber]
            if (bone.value) args.boneId = bone.value
          }
          await run('game.socket', args)
          const fresh = await run('game.inspect', { assetId, index })
          renderSockets(fresh)
          await changed?.()
        })
        row.append(name.field, boneLabel, x.field, y.field, button('saveSocket', () => mutate(false)))
        if (socket.name) row.append(button('remove', () => mutate(true)))
        sockets.append(row)
      }
      for (const socket of result.authoredSockets ?? []) form(socket)
      form()
      if (result.sockets?.length) {
        const list = create('ul')
        for (const { name, x, y, angle } of result.sockets)
          list.append(create('li', name + ': (' + x.toFixed(2) + ', ' + y.toFixed(2) + ') · ' + angle.toFixed(1) + '°'))
        sockets.append(create('p', label('socketPositions')), list)
      }
    }
    renderSockets(data)
  })
}
