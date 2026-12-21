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
function catalogBrowser(catalog) {
  const range = (field) => field?.minimum != null && field?.maximum != null
    ? field.minimum + '–' + field.maximum : ''
  const extra = ({ parameters = {}, subjects = [], styles = [], availability, example, tool, note }) => {
    const axes = ['width', 'height', 'tileSize', 'cols', 'rows', 'scale']
      .filter((key) => range(parameters[key]))
      .map((key) => key + ' ' + range(parameters[key]))
    const choices = ['kind', 'material', 'species', 'system', 'character', 'facing']
      .filter((key) => parameters[key]?.enum)
      .map((key) => key + ': ' + parameters[key].enum.join(', '))
    const sample = example ? tool + ' ' + JSON.stringify(example) : ''
    return [
      [availability, ...axes, ...(styles.length ? styles : parameters.style?.enum ?? [])].filter(Boolean).join(' · '),
      ...choices,
      subjects.map((item) => typeof item === 'string' ? item : item.name).join(', '),
      note, sample,
    ].filter(Boolean).map((line) => '<div>' + esc(t(line)) + '</div>').join('')
  }
  return `<details class="moreSettings" id="generatorCatalog">
    <summary>${esc(t('Generator catalog & limits'))}</summary>
    <div>${esc(t('Only built-in illustration recipes appear as selectable thumbnails here.'))}</div>
    <div>${esc(t('Recipe batches: {min}–{max} items, at most {pixels} output pixels.', {
      ...catalog.limits.items, pixels: catalog.limits.totalPixels.toLocaleString(),
    }))}</div>
    ${catalog.sources.map((source) => `<h3>${esc(t(source.name))}</h3>${
      source.entries.length ? `<ul>${source.entries.map((id) => {
        const entry = catalog.entries.find((item) => item.id === id)
        return `<li><strong>${esc(t(entry.name))}</strong>${extra(entry)}</li>`
      }).join('')}</ul>` : `<div>${esc(t('No entries currently designated.'))}</div>`
    }`).join('')}
  </details>`
}
export async function openGenerator(download, remix = false) {
  const projectId = s.projectId
  const catalog = (await api('generator.catalog')).result
  if (projectId !== s.projectId) return
  const { styles, subjects } = catalog
  const limits = catalog.entries.find(({ id }) => id === 'illustration').parameters
  const original = remix ? asset() : null
  let base = original?.artVersion ? original.generator : {}
  let kind =
    base.kind ||
    subjects.find((v) => v.id === original?.id)?.id ||
    subjects.find((v) => v.id === new URLSearchParams(location.search).get('kind'))?.id ||
    'oak'
  let style = base.style || s.renderStyle || catalog.defaultStyle
  let kit = base.projection === 'item-kit'
  const isFront = camera => !!camera && camera.yaw===catalog.itemKit?.cameras?.front?.yaw &&
    camera.pitch===catalog.itemKit?.cameras?.front?.pitch
  const fullFramingSubjects = new Set(catalog.itemKit?.framing?.full?.subjects ?? [])
  let currentPng = '',
    acceptedPreview,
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
 ${catalogBrowser(catalog)}
 <div class="row"><strong>${esc(t('Art style'))}</strong>${grow}<small id="generatorStyleStatus"></small></div>
 <div class="styleCards">${thumbnailList(styles, 'style')}</div>
 <div class="split">
 ${number('Width', 'width', base.width ?? limits.width.default, limits.width.minimum, limits.width.maximum)}
 ${number('Height', 'height', base.height ?? limits.height.default, limits.height.minimum, limits.height.maximum)}
 ${number('Seed', 'seed', base.seed ?? s.seed ?? 221, 0, 2147483647)}
 <button type="button" id="shuffle" aria-label="${esc(t('Random seed'))}" title="${esc(t('Random seed'))}" class="outline">${I('dices')}</button>
 </div>
 <div class="split">${control('Season', 'season', ['summer', 'autumn', 'winter', 'spring'], base.season || 'summer')}${control('Lighting', 'light', ['left', 'right'], base.light || (/right/i.test(s.p.style.lighting) ? 'right' : 'left'))}${control('Mood', 'mood', ['day', 'dusk', 'frost'], base.mood || 'day')}</div>
 <div id="itemKitControls" hidden>
 <label class="toggle"><input type="checkbox" name="itemKit" ${kit ? 'checked' : ''}> ${esc(t('Item Kit'))}</label>
 <div id="itemKitGeometry" hidden>
 <label class="toggle"><input type="checkbox" name="projectGeometry"> ${esc(t('Camera and pixel scale from project profile'))}</label>
 <div class="split">
 <label class="control">${esc(t('Kit camera'))}<select aria-label="${esc(t('Kit camera'))}" name="kitCamera">
 <option value="three-quarter">${esc(t('Three-quarter'))}</option>
 <option value="front" ${isFront(base.camera) ? 'selected' : ''}>${esc(t('Front view'))}</option>
 </select></label>
 <label class="control">${esc(t('Kit size'))}<select name="kitSize"><option value="32">32 × 32</option><option value="64" ${base.width === 64 ? 'selected' : ''}>64 × 64</option></select></label>
 ${control('Framing', 'framing', ['original', 'full'], base.framing || 'original')}
 </div>
 <p id="kitGeometryNote" class="muted" hidden>${esc(t('The project sets the view and the size of each pixel. This only affects new Item Kit renders.'))}</p>
 </div>
 </div>
 <label class="control">${esc(t('Design note'))}<input name="description" type="text" maxlength="300" value="${esc(base.description || original?.description || '')}" placeholder="${esc(t('Optional. Saved with the asset; does not change the artwork.'))}"></label>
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
    if (fields.description.value.trim()) o.description = fields.description.value.trim()
    if (style === 'pixel') o.resolution = +resolution.value
    if (kit) {
      o.projection = 'item-kit'
      if (fields.projectGeometry.checked) {
        o.geometrySource = 'project'
        delete o.width
        delete o.height
        delete o.resolution
      } else {
        Object.assign(o, { width: +fields.kitSize.value, height: +fields.kitSize.value, resolution: 32 })
        if (fields.kitCamera.value !== 'three-quarter') o.camera = catalog.itemKit.cameras[fields.kitCamera.value]
      }
    }
    if (kit && !group && !comparing && style === 'pixel' && fullFramingSubjects.has(subject) && fields.framing.value === 'full')
      o.framing = 'full'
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
    const opts = JSON.stringify(group || comparing ? { items: choices() } : acceptedPreview?.resolved ?? spec(), null, 2)
    const name = group || comparing ? 'generator.pack' : 'generator.preview'
    $('#recipeBox pre').textContent =
      fields.language.value === 'mcp'
        ? JSON.stringify({ name, arguments: { projectId: s.projectId, ...JSON.parse(opts) } }, null, 2)
        : fields.language.value === 'cli'
          ? `'${JSON.stringify({ ...JSON.parse(opts), projectId: s.projectId })}' | node cli.js ${name} - output.${group || comparing ? 'zip' : 'png'}`
          : `import { studio } from 'spriteforge'\nconst client = studio({ projectId: '${s.projectId}' })\nawait client.save('${name}', ${opts}, 'output.${group || comparing ? 'zip' : 'png'}')\nclient.close()`
  }
  function sync() {
    const eligible = !group && !comparing && style === 'pixel' && catalog.itemKit?.subjects.includes(kind)
    if (!eligible) kit = false
    fields.itemKit.checked = kit
    const profileGeometry=kit&&fields.projectGeometry.checked
    $('#itemKitGeometry').hidden = !kit
    fields.projectGeometry.disabled = !kit
    for(const field of [fields.kitSize,fields.kitCamera]){
      field.disabled=!kit||profileGeometry
      field.closest('label').hidden=profileGeometry
    }
    $('#kitGeometryNote').hidden=!profileGeometry
    const framingEligible = eligible && kit && fullFramingSubjects.has(kind)
    fields.framing.disabled = !framingEligible
    fields.framing.closest('label').hidden = !framingEligible
    $('#itemKitControls').hidden = !eligible
    for (const key of ['width','height','resolution','detail','season','mood']) {
      fields[key].disabled = kit
      fields[key].parentElement.hidden = kit
    }
    for (let btn of root.querySelectorAll('button[data-kind]'))
      btn.classList.toggle('picked', group ? queue.has(btn.dataset.kind) : btn.dataset.kind === kind)
    for (let btn of root.querySelectorAll('button[data-style]'))
      btn.classList.toggle('picked', btn.dataset.style === style)
    const subject = subjects.find((item) => item.id === kind)
    const name = t(subject.name)
    const source = t(catalog.sources.find(({ id }) => id === subject.source).name)
    $('#subjectName').textContent = group ? t('{count} selected', { count: queue.size }) : name + ' · ' + source
    $('#assetTitle').textContent = group ? t('Asset pack') : name
    $('#generatorStyleStatus').textContent = t(s.p.style.locked ? 'Palette locked' : '6 styles')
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
    fields.resolution.parentElement.hidden = kit || (style !== 'pixel' && !comparing)
    if (root.dataset.style !== kind) {
      root.dataset.style = kind
      tiles(
        root,
        'style',
        styles.map(({ id }) => ({ kind, style: id, width: 76, height: 76, seed: 221 })),
      ).catch(error)
    }
    $('#stageLabel').textContent = t('Rendering…')
    $('#artInfo').textContent = ''
    const current = ++revision
    acceptedPreview = null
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
        if (projectId !== s.projectId) return
        const multiple = group || comparing
        const items = choices()
        const args = multiple ? { items } : items[0]
        const { result: r, version } = await api(multiple ? 'generator.compare' : 'generator.preview', args)
        if (current !== revision || !form.isConnected || s.projectId !== projectId) return
        acceptedPreview = { tool: multiple ? 'generator.variants' : 'generator.create',
          args:!multiple&&profileGeometry?r.recipe:args,
          items:!multiple&&profileGeometry?[r.recipe]:items, version, resolved:!multiple&&profileGeometry?r.recipe:null }
        currentPng = r.data
        if (comparing) thumbnailGrid(r, [...$('#compareSet').querySelectorAll('button')])
        $('#art').src = r.vectorPreview ? 'data:image/svg+xml;base64,' + r.vectorPreview : img(r.data)
        $('#art').style.imageRendering = style === 'pixel' ? 'pixelated' : 'auto'
        $('#stageLabel').textContent = comparing
          ? t('Select a style to inspect it')
          : group
            ? t('Contact sheet')
            : `${r.recipe.width} × ${r.recipe.height} px`
        $('#artInfo').textContent = comparing
          ? t('Same seed · 6 styles')
          : group
            ? t('Includes textures and atlas')
            : t('{count} editable layers · {format}', {
                count: r.layers.length,
                format: r.vector ? 'PNG + SVG' : 'PNG',
              })
        if(!multiple&&kit){
          const camera=t(isFront(r.recipe.camera)?'Front view':'Three-quarter')
          $('#artInfo').textContent += ' · '+t('{camera} · {scale}× pixel scale',{camera,scale:r.recipe.width/r.recipe.resolution})
        }
        if(profileGeometry)code()
        valid = true
        $('#createArt').disabled = $('#savePng').disabled = $('#saveZip').disabled = false
      } catch (e) {
        if (current === revision && form.isConnected) {
          if (profileGeometry) $('#art').removeAttribute('src')
          error(e)
        }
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
    if (e.target.name === 'itemKit') kit = e.target.checked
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
    const slated = acceptedPreview
    if (!valid || !slated || projectId !== s.projectId) return
    const b = e.currentTarget
    b.disabled = true
    try {
      const { result } = await api('generator.pack', { items: slated.items, expectedVersion: slated.version })
      if (acceptedPreview === slated && projectId === s.projectId) download(result)
    } catch (e) {
      if (acceptedPreview !== slated || !form.isConnected) return
      if (e.code === 'CONFLICT') sync()
      else error(e)
    } finally {
      if (acceptedPreview === slated) b.disabled = false
    }
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    const slated = acceptedPreview
    if (!valid || !slated || projectId !== s.projectId) return
    const button = $('#createArt')
    button.disabled = true
    valid = false
    try {
      s.renderStyle = style
      await change(
        slated.tool,
        { ...slated.args, expectedVersion: slated.version },
        true,
        'Draft saved · inspect in Quality Lab',
      )
      if (form.isConnected) modal.close()
    } catch (e) {
      if (acceptedPreview !== slated || !form.isConnected) return
      if (e.code === 'CONFLICT') {
        sync()
        return
      }
      error(e)
      valid = true
      button.disabled = false
    }
  }
  sync()
}
