export function openFrameSfx({ $, esc, t, dialog, field, num, split, info, api, change, asset, s }) {
  const target = asset()
  const index = s.frame, projectId = s.projectId, version = s.version
  const frame = target?.frames[index]
  if (!frame) return
  const saved = frame.sfx
  const preset = 'stone-impact'
  const agrees = () => s.projectId === projectId && asset()?.id === target.id && s.version === version && s.frame === index
  const confirmContext = () => {
    if (!agrees()) throw Error(t('Frame changed. Reopen frame sound and try again.'))
  }
  const options = (values) => ({ preset, seed: values.seed, durationMs: values.durationMs, gain: values.volume / 100 })
  dialog('Frame sound', 'volume-2',
    info(t('Stone impact · Frame {number}', { number: index + 1 })) +
    info('Generate a local WAV preview, then attach it to this frame. The preview does not change the project.') +
    info('Playable scenes include sounds on linked Mine and Dig clips. Other frame sounds stay in the editable project.') +
    field('event', 'Event', frame.event || 'stone-impact', 'text', 'required maxlength="96"') +
    split(num('seed', 'Seed', saved?.seed ?? 42, 0, 2147483647),
      num('durationMs', 'Duration · milliseconds', saved?.durationMs ?? 240, 80, 500),
      num('volume', 'Volume %', Math.round((saved?.gain ?? .72) * 100), 0, 100)) +
    '<div class="row">' +
    '<button id="sfx-generate" type="button" class="outline">' + esc(t('Generate WAV preview')) + '</button>' +
    (saved ? '<button id="sfx-clear" type="button" class="outline">' + esc(t('Remove sound')) + '</button>' : '') +
    '</div><audio id="sfx-audio" controls preload="metadata" style="width:100%" hidden></audio>' +
    '<p id="sfx-status" class="muted" role="status"></p>',
    'Assign sound to frame', async (values) => {
      confirmContext()
      await change('sfx.assign_frame', { assetId: target.id, index, event: values.event,
        expectedVersion: version, ...options(values) }, false, 'Sound assigned to frame.')
    })
  const shell = $('dialog'), form = shell.querySelector('form')
  const audio = form.querySelector('#sfx-audio'), status = form.querySelector('#sfx-status')
  const generate = form.querySelector('#sfx-generate'), clear = form.querySelector('#sfx-clear')
  let url, request = 0
  function release() {
    if (url) URL.revokeObjectURL(url)
    url = undefined
    audio.pause()
    audio.removeAttribute('src')
    audio.hidden = true
  }
  function reset() { request++; release(); status.textContent = ''; generate.disabled = false }
  form.addEventListener('input', reset)
  shell.addEventListener('close', () => { request++; release() }, { once: true })
  generate.onclick = async () => {
    if (!form.reportValidity()) return
    const token = ++request
    release()
    generate.disabled = true
    status.textContent = t('Generating sound preview…')
    try {
      confirmContext()
      const values = Object.fromEntries([...new FormData(form)].map(([name, value]) =>
        [name, name === 'event' ? value : Number(value)]))
      const { result } = await api('sfx.preview', options(values))
      if (!shell.open || !form.isConnected || token !== request) return
      url = URL.createObjectURL(new Blob([Uint8Array.from(atob(result.data), (byte) => byte.charCodeAt(0))],
        { type: 'audio/wav' }))
      audio.src = url
      audio.hidden = false
      status.textContent = t('Preview ready. Press Play to listen.')
    } catch (error) {
      if (form.isConnected && token === request) status.textContent = error.message
    } finally {
      if (form.isConnected && token === request) generate.disabled = false
    }
  }
  if (clear) clear.onclick = async () => {
    clear.disabled = true
    try {
      confirmContext()
      await change('sfx.clear_frame', { assetId: target.id, index, expectedVersion: version }, false, 'Sound removed.')
      if (form.isConnected) shell.close()
    } catch (error) {
      if (form.isConnected) { status.textContent = error.message; clear.disabled = false }
    }
  }
}
