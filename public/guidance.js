import { $, B, I, s, asset, drawUI, icons, esc, action, run, toast, tools } from './app.js'
import { languages, setLocale, t } from './i18n.js'
import { defaults, readPreferences, savePreferences } from './preferences.js'

const label = (text) => esc(t(text))

function show(title, icon, content) {
  const modal = $('dialog')
  const focus = document.activeElement
  modal.className = 'guidance'
  modal.setAttribute('aria-labelledby', 'guide-title')
  const mark =
    icon === 'circle-help' ? '<img src="/spriteforge.svg" width="32" height="32" alt="Spriteforge">' : I(icon)
  modal.innerHTML = `<div class="row dh">${mark}<h2 id="guide-title">${label(title)}</h2><span class="grow"></span>${B('dismiss', 'x', 'Close')}</div>${content}`
  icons()
  if (!modal.open) modal.showModal()
  modal.onclick = (event) => {
    if (event.target === modal) modal.close()
  }
  modal.onclose = () => {
    if (modal.open) return
    modal.removeAttribute('aria-labelledby')
    modal.replaceChildren()
    focus?.isConnected && focus.focus()
  }
  return modal
}

const getShortcuts = () => [
  ['Commands', 'Ctrl/⌘ K'],
  ['Undo', 'Ctrl/⌘ Z'],
  ['Redo', 'Ctrl/⌘ ⇧ Z'],
  ['Clear selection', 'Ctrl/⌘ D'],
  ['Export', 'Ctrl/⌘ S'],
  ['Generator Lab', '⇧ G'],
  ['Focus mode', 'F'],
  ['Fit to view', '0'],
  ['Playback', 'Space'],
  ['Swap colors', 'X'],
  ...tools.filter(Boolean).map(([, , title, key]) => [title, key]),
]

const nav = [
  ['general', 'sliders-horizontal', 'General'],
  ['shortcuts', 'keyboard', 'Shortcuts'],
  ['data', 'database', 'Project data'],
]

function select(name, title, options, current, translate = true) {
  return `<label class="control">${label(title)}<select name="${name}">${options
    .map(
      ([value, text]) =>
        `<option value="${value}" ${value === current ? 'selected' : ''}>${translate ? label(text) : esc(text)}</option>`,
    )
    .join('')}</select></label>`
}

const checkbox = (name, pref, text) =>
  `<label class="pref-toggle"><span>${label(text)}</span><input type="checkbox" name="${name}" ${pref ? 'checked' : ''}></label>`
const helpText = (text) => `<p class="muted">${label(text)}</p>`

function general(prefs) {
  return `<form id="studio-preferences">
    <section><h3>${label('Appearance')}</h3><div class="pref-fields">
      ${select('language', 'Interface language', languages, prefs.language, false)}
      ${select(
        'theme',
        'Theme',
        [
          ['dark', 'Dark'],
          ['light', 'Light'],
          ['system', 'System'],
        ],
        prefs.theme,
      )}
    </div>${helpText('Language and appearance are saved in this browser.')}</section>
    <section><h3>${label('Canvas')}</h3>
      ${checkbox('grid', prefs.grid, 'Show pixel grid on startup')}
      ${checkbox('snap', prefs.snap, 'Snap to tile grid on startup')}
      ${checkbox('checkerboard', prefs.checkerboard, 'Use checkerboard for transparency')}
      ${helpText('These defaults apply when the editor opens. Use the canvas toolbar to change them for the current session.')}
    </section>
    <div class="pref-footer"><button type="button" id="reset-preferences">${I('rotate-ccw')}${label('Reset preferences')}</button>
      <button class="primary" type="submit">${label('Save settings')}</button></div>
  </form>`
}

const shortcutList = () => `<section><h3>${label('Keyboard shortcuts')}</h3>
    <input type="search" id="shortcut-search" placeholder="${label('Search shortcuts…')}" aria-label="${label('Search shortcuts…')}">
    <div id="shortcut-list"></div>
  </section>`

const projectData = () => `<section><h3>${label('Active project')}</h3>
    <strong>${esc(s.p.name)}</strong>
    ${helpText('The export includes asset images and metadata. The SQLite database holds the full editing history.')}
    ${B('projectBundle', 'download', 'Project pack · ZIP', 'outline', 'Project pack · ZIP')}
  </section>`

export function openPreferences(page = 'general') {
  if (!nav.some(([id]) => id === page)) page = 'general'
  const openPage = nav.find(([id]) => id === page)
  const modal = show(
    'Settings',
    'settings',
    `<div class="pref-layout">
    <nav class="pref-nav" aria-label="${label('Settings')}">
      ${nav.map(([id, icon, name]) => `<button type="button" data-pref-page="${id}" aria-current="${id === page ? 'page' : 'false'}">${I(icon)}${label(name)}</button>`).join('')}
      <hr>${B('guide', 'circle-help', 'Quick start', '', 'Quick start')}
    </nav>
    <div class="pref-content" aria-label="${label(openPage[2])}">
      ${page === 'general' ? general(readPreferences()) : page === 'data' ? projectData() : shortcutList()}
    </div>
  </div>`,
  )
  for (const button of modal.querySelectorAll('[data-pref-page]'))
    button.onclick = () => {
      openPreferences(button.dataset.prefPage)
      modal.querySelector('[aria-current=page]').focus()
    }
  if (page === 'shortcuts') {
    const filter = $('#shortcut-search')
    const update = () => {
      const query = filter.value.trim().toLocaleLowerCase(document.documentElement.lang)
      const matching = getShortcuts().filter(([title, keys]) =>
        [t(title), title, keys].some((value) =>
          value.toLocaleLowerCase(document.documentElement.lang).includes(query),
        ),
      )
      $('#shortcut-list').innerHTML =
        matching
          .map(
            ([title, keys]) =>
              `<div class="shortcut-row"><span>${label(title)}</span><kbd>${esc(keys)}</kbd></div>`,
          )
          .join('') || helpText('No matching shortcuts')
    }
    filter.oninput = update
    update()
  }
  if (page === 'general') {
    const form = $('#studio-preferences')
    function apply(value, message) {
      const prefs = savePreferences(value)
      s.grid = prefs.grid
      s.snap = prefs.snap
      s.flat = !prefs.checkerboard
      setLocale(prefs.language)
      drawUI()
      openPreferences()
      $('#studio-preferences [type=submit]').focus()
      toast(prefs.persisted ? message : 'Storage unavailable. Settings apply until you reload.')
    }
    form.onsubmit = (event) => {
      event.preventDefault()
      const fields = new FormData(form)
      run(
        Promise.resolve().then(() =>
          apply(
            {
              language: fields.get('language'),
              theme: fields.get('theme'),
              grid: fields.has('grid'),
              snap: fields.has('snap'),
              checkerboard: fields.has('checkerboard'),
            },
            'Settings saved',
          ),
        ),
      )
    }
    $('#reset-preferences').onclick = () =>
      run(Promise.resolve().then(() => apply(defaults, 'Preferences reset')))
  }
}

const topics = [
  [
    'sparkles',
    'Create and compare',
    'Open Create, choose a subject, and use Compare to preview six styles with the same seed. Generate saves an editable asset. ZIP exports the preview as a pack.',
    'forge',
    'Open Create',
  ],
  [
    'pencil',
    'Draw on layers',
    'Select an asset in the library. Choose or add a layer, then use Pencil or Eraser on the canvas. The eye toggles visibility and the lock protects a layer.',
    'studio',
    'Open Studio',
  ],
  [
    'clapperboard',
    'Make a playable character',
    'Start from a template for an animated character, or draw and import your own views. For a first custom clip, draw one pose, duplicate the frame and change the pose. In Frame settings, give both frames the same tag. Check the loop before exporting.',
    'customCharacter',
    'Open Character Creator',
  ],
  [
    'clapperboard',
    'Animate a layer',
    'Open Animation, select a layer, and use Loop to add motion. Select a frame and use the diamond button to adjust a keyframe.',
    'animation',
    'Open Animation',
  ],
  [
    'download',
    'Review and export',
    'Open Quality Lab from Properties and inspect the image after technical checks. Use Export for a PNG or choose an atlas, animation, or engine pack.',
    'export',
    'Open export center',
  ],
  [
    'cable',
    'Work from an MCP client',
    'Start mcp.js with Node.js in your client configuration. Use the tool registry to find operations, inspect schemas, and try example arguments.',
    'tools',
    'Open tool registry',
  ],
]

export function openGuide() {
  const modal = show(
    'Quick start',
    'circle-help',
    `<div class="pref-content guide-content">
    <p class="muted">${label('Start with the bundled Woodland Tales project or generate a test asset to learn the editor.')}</p>
    ${topics
      .map(
        ([icon, title, explanation, key, link]) => `<section class="guide-topic">
      <div class="guide-icon">${I(icon)}</div><div>
        <h3>${label(title)}</h3>${helpText(explanation)}
        <button type="button" class="outline" data-guide-open="${key}">${label(link)}${I('arrow-right')}</button>
      </div></section>`,
      )
      .join('')}
    ${B('settings:shortcuts', 'keyboard', 'Keyboard shortcuts', 'outline', 'Keyboard shortcuts')}
  </div>`,
  )
  for (const button of modal.querySelectorAll('[data-guide-open]'))
    button.onclick = () => {
      const target = button.dataset.guideOpen
      if (!asset() && ['animation', 'export'].includes(target)) {
        toast('Select an asset first')
        return
      }
      modal.close()
      run(action(target))
    }
}
