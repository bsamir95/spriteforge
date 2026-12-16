import { s, $, esc, asset, api, action, change, icons, I, grow, B } from './app.js'
import { t, optionLabel, errorText } from './i18n.js'

const item = (tag, attributes, text = '') => `<${tag} ${attributes}>${text}</${tag}>`
const control = (heading, name, values, value) =>
  `<label class="control">${esc(t(heading))}<select name="${name}">${values.map((v) => item('option', `value="${v}" ${value === v ? 'selected' : ''}`, esc(optionLabel(v.toUpperCase() === v ? v : v.charAt(0).toUpperCase() + v.slice(1))))).join('')}</select></label>`
function number(title, name, value, min, max) {
  return `<label class="control">${esc(t(title))}<input name="${name}" type="number" required value="${value}" min="${min}" max="${max}"></label>`
}
const img = (data) => 'data:image/png;base64,' + data
const getSeed = () => Math.floor(Math.random() * 100000000)
const sheetCache = new Map()
function thumbnailGrid(result, nodes) {
  const n = nodes.length,
    cols = n <= 4 ? n : Math.ceil(Math.sqrt(n * 1.4)),
    rows = Math.ceil(n / cols)
  nodes.forEach((btn, i) => {
    const icon = btn.querySelector('i')
    if (!icon) return
    icon.style.backgroundImage = `url("${img(result.data)}")`
    icon.style.backgroundSize = `${cols * 100}% ${rows * 100}%`
    icon.style.backgroundPosition = `${((i % cols) * 100) / Math.max(1, cols - 1)}% ${(Math.floor(i / cols) * 100) / Math.max(1, rows - 1)}%`
  })
}
function thumbnailList(items, key) {
  return items
    .map(
      (t) =>
        `<button type="button" title="${esc(optionLabel(t.name))}" aria-label="${esc(optionLabel(t.name))}" data-${key}="${t.id}"><i></i>${key === 'style' ? esc(optionLabel(t.name)) : ''}</button>`,
    )
    .join('')
}
async function tiles(root, key, items) {
  const hash = s.projectId + ':' + s.p.style.version + ':' + JSON.stringify(items)
  let result = sheetCache.get(hash)
  if (!result) {
    result = (await api('generator.compare', { items })).result
    if (sheetCache.size > 12) sheetCache.clear()
    sheetCache.set(hash, result)
  }
  if (root.isConnected && root.dataset[key] === items[0].kind)
    thumbnailGrid(result, [...root.querySelectorAll('[data-' + key + ']')])
}
export async function openGenerator(download, remix = false) {
  const catalog = (await api('generator.catalog')).result
  const { styles, subjects } = catalog
  const original = remix ? asset() : null
  let base = original?.artVersion ? original.generator : {}
  let kind =
    base.kind ||
    subjects.find((v) => v.id === original?.id)?.id ||
    subjects.find((v) => v.id === new URLSearchParams(location.search).get('kind'))?.id ||
    'oak'
  let style = base.style || s.renderStyle || catalog.defaultStyle
  let currentPng = '',
    group = false,
    queue = new Set([kind]),
    revision = 0,
    timer,
    valid = false
  const modal = $('dialog')
  modal.className = 'forge'
  modal.setAttribute('aria-labelledby','forge-title')
  modal.innerHTML = `<form>
 <div class="dh row">${I('sparkles')}<h2 id="forge-title">${esc(t(remix ? 'Remix asset' : 'Generator Lab'))}</h2>${grow}
 <button type="button" data-do="advanced" class="outline">${I('blocks')}${esc(t('More generators'))}</button>${B('dismiss', 'x', 'Close')}</div>
 <div class="forgeMain">
 <div class="forgeControls">
 <div class="row"><strong>${esc(t('Subject'))}</strong><span id="subjectName"></span>${grow}<button type="button" class="tiny" id="packMode">${I('layers')} ${esc(t('Multi-select'))}</button></div>
 <div class="subjects">${thumbnailList(subjects, 'kind')}</div>
 <div class="row"><strong>${esc(t('Art style'))}</strong>${grow}<small>${esc(t(s.p.style.locked ? 'Palette locked' : '6 styles'))}</small></div>
 <div class="styleCards">${thumbnailList(styles, 'style')}</div>
 <div class="split">
 ${number('Width', 'width', base.width || 192, 16, 1024)}
 ${number('Height', 'height', base.height || 192, 16, 1024)}
 ${number('Seed', 'seed', base.seed ?? s.seed ?? 221, 0, 2147483647)}
 <button type="button" id="shuffle" aria-label="${esc(t('Random seed'))}" title="${esc(t('Random seed'))}" class="outline">${I('dices')}</button>
 </div>
 <div class="split">${control('Season', 'season', ['summer', 'autumn', 'winter', 'spring'], base.season || 'summer')}${control('Lighting', 'light', ['left', 'right'], base.light || (/right/i.test(s.p.style.lighting) ? 'right' : 'left'))}${control('Mood', 'mood', ['day', 'dusk', 'frost'], base.mood || 'day')}</div>
 <details class="moreSettings"><summary>${esc(t('Details & color'))}</summary>
 <div class="split">${number('Detail %', 'detail', Math.round((base.detail ?? 1) * 100), 0, 200)}${number('Pixel resolution', 'resolution', base.resolution || 80, 16, 512)}
 <label class="toggle"><input type="checkbox" name="shadow" ${base.shadow === false ? '' : 'checked'}> ${esc(t('Shadow'))}</label></div>
 <div class="split treeSettings">${number('Density %', 'density', Math.round((base.density || 1) * 100), 10, 200)}${number('Trunk %', 'trunk', Math.round((base.trunk || 0.46) * 100), 36, 54)}${number('Wind %', 'wind', Math.round((base.wind || 0) * 100), -100, 100)}</div>
 <div class="row"><label class="toggle"><input type="checkbox" name="tint" ${base.accent ? 'checked' : ''}> ${esc(t('Custom accent'))}</label><input aria-label="${esc(t('Accent'))}" type="color" name="accent" value="${base.accent || '#6f81ed'}"></div></details>
 </div>
 <div class="forgeStage">
 <div class="row"><strong class="cut" id="assetTitle"></strong>${grow}<button type="button" id="compareArt">${I('panels-top-left')} ${esc(t('Compare'))}</button><button type="button" id="surround" title="${esc(t('Cycle backdrop'))}" aria-label="${esc(t('Cycle backdrop'))}">${I('contrast')}</button></div>
 <div class="forgeBack preview"><img id="art" alt="${esc(t('Generated preview'))}"><div id="compareSet" hidden>${thumbnailList(styles, 'style')}</div><small id="stageLabel"></small></div>
 <div class="row"><span id="artInfo"></span>${grow}<button type="button" id="recipeBtn">${I('code-xml')} ${esc(t('Code'))}</button></div>
 <div id="recipeBox" hidden><div class="row">${control('Format', 'language', ['sdk', 'cli', 'mcp'], 'sdk')}${grow}<button type="button" id="clip">${I('copy')}${esc(t('Copy'))}</button></div><pre></pre></div>
 <div id="err" class="danger"></div>
 </div></div>
 <div class="actions row"><span class="localTag"><i class="dot"></i> ${esc(t('Local render'))}</span>${grow}
 <button type="button" class="outline" id="savePng">${I('download')} PNG</button>
 <button type="button" class="outline" id="saveZip">${I('package')} ZIP</button>
 <button class="primary" id="createArt">${I('plus')}<span>${esc(t('Generate'))}</span></button>
 </div></form>`
  const form = modal.querySelector('form'),
    root = modal.querySelector('.forgeControls'),
    fields = form.elements
  icons()
  if (!modal.open) modal.showModal()
  modal.onclick = (e) => {
    if (e.target === modal) modal.close()
  }
  modal.onclose = () => {
    clearTimeout(timer)
    if (!modal.open) {
      modal.removeAttribute('aria-labelledby')
      modal.replaceChildren()
    }
  }
  function spec(subject = kind) {
    const { width, height, seed, season, light, mood, detail, density, trunk, wind, accent, resolution } =
      fields
    const o = {
      kind: subject,
      style,
      width: +width.value,
      height: +height.value,
      seed: +seed.value,
      season: season.value,
      light: light.value,
      mood: mood.value,
      shadow: fields.shadow.checked,
      detail: +detail.value / 100,
    }
    if (style === 'pixel') o.resolution = +resolution.value
    if (fields.tint.checked) o.accent = accent.value
    if (['oak', 'pine', 'cherry'].includes(subject))
      Object.assign(o, {
        trunk: +trunk.value / 100,
        density: +density.value / 100,
        wind: +wind.value / 100,
        thickness: base.thickness ?? 1,
      })
    return o
  }
  let comparing = new URLSearchParams(location.search).has('compare')
  const choices = () =>
    group
      ? [...queue].map(spec)
      : comparing
        ? styles.map(({ id }) => ({ ...spec(), style: id, resolution: +fields.resolution.value }))
        : [spec()]
  function code() {
    const opts = JSON.stringify(group || comparing ? { items: choices() } : spec(), null, 2)
    const name = group || comparing ? 'generator.pack' : 'generator.preview'
    $('#recipeBox pre').textContent =
      fields.language.value === 'mcp'
        ? JSON.stringify({ name, arguments: { projectId: s.projectId, ...JSON.parse(opts) } }, null, 2)
        : fields.language.value === 'cli'
          ? `'${JSON.stringify({ ...JSON.parse(opts), projectId: s.projectId })}' | node cli.js ${name} - output.${group || comparing ? 'zip' : 'png'}`
          : `import { studio } from 'spriteforge'\nconst client = studio({ projectId: '${s.projectId}' })\nawait client.save('${name}', ${opts}, 'output.${group || comparing ? 'zip' : 'png'}')\nclient.close()`
  }
  function sync() {
    for (let btn of root.querySelectorAll('button[data-kind]'))
      btn.classList.toggle('picked', group ? queue.has(btn.dataset.kind) : btn.dataset.kind === kind)
    for (let btn of root.querySelectorAll('button[data-style]'))
      btn.classList.toggle('picked', btn.dataset.style === style)
    const name = t(subjects.find((item) => item.id === kind).name)
    $('#subjectName').textContent = group ? t('{count} selected', { count: queue.size }) : name
    $('#assetTitle').textContent = group ? t('Asset pack') : name
    $('#createArt span').textContent = group
      ? t('Create {count}', { count: queue.size })
      : comparing
        ? t('Create all 6')
        : t('Generate')
    $('#compareArt').classList.toggle('active', comparing)
    $('#compareArt').hidden = group
    $('#art').hidden = comparing
    $('#compareSet').hidden = !comparing
    $('#packMode').classList.toggle('active', group)
    $('#savePng').hidden = group || comparing
    $('.treeSettings').hidden = !group && !['oak', 'pine', 'cherry'].includes(kind)
    fields.resolution.parentElement.hidden = style !== 'pixel' && !comparing
    if (root.dataset.style !== kind) {
      root.dataset.style = kind
      tiles(
        root,
        'style',
        styles.map(({ id }) => ({ kind, style: id, width: 76, height: 76, seed: 221 })),
      ).catch(error)
    }
    $('#stageLabel').textContent = t('Rendering…')
    const current = ++revision
    clearTimeout(timer)
    valid = false
    $('#err').textContent = ''
    $('#createArt').disabled = $('#savePng').disabled = $('#saveZip').disabled = true
    if (!form.checkValidity()) {
      $('#stageLabel').textContent = t('Check parameters')
      return
    }
    code()
    timer = setTimeout(async () => {
      try {
        const { result: r } = await api(
          group || comparing ? 'generator.compare' : 'generator.preview',
          group || comparing ? { items: choices() } : spec(),
        )
        if (current !== revision || !form.isConnected) return
        currentPng = r.data
        if (comparing) thumbnailGrid(r, [...$('#compareSet').querySelectorAll('button')])
        $('#art').src = r.vectorPreview ? 'data:image/svg+xml;base64,' + r.vectorPreview : img(r.data)
        $('#art').style.imageRendering = style === 'pixel' ? 'pixelated' : 'auto'
        $('#stageLabel').textContent = comparing
          ? t('Select a style to inspect it')
          : group
            ? t('Contact sheet')
            : `${fields.width.value} × ${fields.height.value} px`
        $('#artInfo').textContent = comparing
          ? t('Same seed · 6 styles')
          : group
            ? t('Includes textures and atlas')
            : t('{count} editable layers · {format}', {
                count: r.layers.length,
                format: r.vector ? 'PNG + SVG' : 'PNG',
              })
        valid = true
        $('#createArt').disabled = $('#savePng').disabled = $('#saveZip').disabled = false
      } catch (e) {
        if (current === revision && form.isConnected) error(e)
      }
    }, 85)
  }
  function error(e) {
    if (form.isConnected) {
      $('#err').textContent = errorText(e)
      $('#stageLabel').textContent = t('Check settings')
    }
  }
  root.dataset.kind = subjects[0].id
  tiles(
    root,
    'kind',
    subjects.map((t) => ({ kind: t.id, style: 'cartoon', width: 64, height: 64, seed: 221 })),
  ).catch(error)
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b) return
    if (b.dataset.kind) {
      kind = b.dataset.kind
      if (group) {
        if (queue.has(kind)) {
          if (queue.size > 1) queue.delete(kind)
        } else queue.add(kind)
      } else queue = new Set([kind])
    } else if (b.dataset.style) {
      style = b.dataset.style
      comparing = false
    } else if (b.id === 'packMode') {
      group = !group
      comparing = false
      queue = new Set([kind])
    } else if (b.id === 'shuffle') fields.seed.value = getSeed()
    else return
    sync()
  }
  root.oninput = (e) => {
    if (e.target.name === 'accent') fields.tint.checked = true
    sync()
  }
  $('#compareArt').onclick = () => {
    comparing = !comparing
    sync()
  }
  $('#compareSet').onclick = (e) => {
    const el = e.target.closest('[data-style]')
    if (el && valid) {
      style = el.dataset.style
      comparing = false
      sync()
    }
  }
  $('#surround').onclick = () => {
    const bg = $('.forgeBack')
    bg.dataset.tone = bg.dataset.tone === 'ivory' ? 'night' : bg.dataset.tone === 'night' ? '' : 'ivory'
  }
  $('#recipeBtn').onclick = () => {
    $('#recipeBox').hidden = !$('#recipeBox').hidden
    code()
  }
  fields.language.onchange = code
  $('#clip').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('#recipeBox pre').textContent)
      $('#clip').textContent = t('Copied')
    } catch {
      $('#clip').textContent = t('Select text below')
    }
  }
  $('#savePng').onclick = () => {
    if (valid) download({ fileName: kind + '-' + style + '.png', mimeType: 'image/png', data: currentPng })
  }
  $('#saveZip').onclick = async (e) => {
    if (!valid) return
    const b = e.currentTarget
    b.disabled = true
    try {
      download((await api('generator.pack', { items: choices() })).result)
    } catch (e) {
      error(e)
    } finally {
      b.disabled = false
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (!valid) return
    const button = $('#createArt')
    button.disabled = true
    valid = false
    try {
      s.renderStyle = style
      await change(
        group || comparing ? 'generator.variants' : 'generator.create',
        group || comparing ? { items: choices() } : spec(),
        true,
        'Draft saved · inspect in Quality Lab',
      )
      if (form.isConnected) modal.close()
    } catch (e) {
      error(e)
      valid = true
      button.disabled = false
    }
  }
  sync()
}
