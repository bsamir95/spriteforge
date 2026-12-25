import { $, B, I, s, asset, drawUI, icons, esc, action, run, toast, tools, layer } from './app.js'
import { languages, setLocale, t } from './i18n.js'
import { browserValue, defaults, readPreferences, remember, savePreferences } from './preferences.js'
import { supportsDetailContrast } from './detail-contrast-panel.js'
import { isReferenceGuideAsset } from './reference-guide-target.js'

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

const starterKey = 'firstUseHandled'
const starterContext = new URLSearchParams(location.search)
let starterDismissed = false

function dismissStarter() {
  starterDismissed = true
  remember(starterKey, '1')
  const banner = $('#first-use')
  if (banner) banner.hidden = true
}

export function renderFirstUse() {
  const banner = $('#first-use')
  if (!banner) return
  const pristineSample = s.p?.id === 'woodland' && s.p.projects?.length === 1 && !s.p.undo
  banner.hidden = !pristineSample || starterDismissed || !!browserValue(starterKey) || !!browserValue('project') ||
    ['project','asset','kind','compare'].some(key => starterContext.has(key))
  if (banner.hidden) return
  banner.innerHTML = '<p>' + label('New to Spriteforge?') + '</p>' +
    '<button type="button" class="outline" data-start-here>' + label('Start here') + '</button>' +
    '<button type="button" aria-label="' + label('Dismiss getting started') + '" title="' + label('Dismiss getting started') + '" data-start-dismiss>×</button>'
  banner.querySelector('[data-start-here]').onclick = openStartHere
  banner.querySelector('[data-start-dismiss]').onclick = dismissStarter
}

export function openStartHere() {
  const modal = show('Start here', 'circle-help', `
    <section class="pref-content start-here-options">
      <p>${label('Choose how to start. Your existing projects stay unchanged.')}</p>
      <button type="button" class="primary" data-start-choice="newProject">${label('Start a blank project')}</button>
      <button type="button" class="outline" data-start-choice="explore">${label(s.projectId==='woodland' ? 'Keep exploring the sample' : 'Stay in the current project')}</button>
      <button type="button" class="outline" data-start-choice="openProjectFile">${label('Open editable project')}</button>
    </section>`)
  modal.querySelector('.start-here-options').addEventListener('click', event => {
    const choice = event.target.closest('[data-start-choice]')?.dataset.startChoice
    if (!choice) return
    dismissStarter()
    modal.close()
    if (choice !== 'explore') run(action(choice))
  })
  const heading = modal.querySelector('#guide-title')
  heading.tabIndex = -1
  heading.focus()
}

let selectedGuidePath='draw'
const guidePaths=[
  ['draw','pen-tool','Draw a vector prop','Blank canvas to five linked looks'],
  ['map','map','Build a playable map','Tiles, props and an engine export'],
  ['character','clapperboard','Make a playable character','From poses to a game-ready sheet'],
  ['reference','scan','Prepare a reference sprite','From reference image to editable asset and export'],
]

function guideSteps(path) {
  const a=asset()
  const target = (action, name) => [action, name, a.id]
  const character = !!a && (Boolean(a.directionSet?.members) || (a.category === 'Characters' && Boolean(a.skeleton)))
  const stageMap = !!a && Array.isArray(a.grid) && !!a.atlasId && a.tileSize === 32
  const stage = !!a?.sceneStage
  const compatible=a&&!a.styleFamily&&a.frames?.length===1&&a.width>=16&&a.height>=16&&a.width<=512&&a.height<=512
  const hasVectors=compatible&&a.layers?.some(l=>l.vector?.paths?.length)
  if(path==='draw') return [
    ['Start with a blank canvas','Click the corners, close the contour and save the vector layer. No SVG or path text required.',
      ['createVectorCanvas','New vector canvas'], ...(compatible?[target('vectorSketch','Draw on selected asset')]:[])],
    ['Preview five linked looks','Link the vector layer to preview five looks. The original stays unchanged. Select your vector drawing in the library first.',
      ...(a?.styleFamily?[target('styleFamily','Open Style Family')]:hasVectors?[target('adoptStyleFamily','Link styles from this drawing')]:[])],
    ['Put the object in a scene','Place it on a saved tile map. Choose the scene style and export the same look to Godot or Phaser.',
      ['sceneEditor','Open Scene Editor']],
  ]
  if(path==='map') return [
    ['Start with terrain','Use 32×32 px tiles. For two of your own textures, choose “Start with your own PNGs” in Tileset Creator. Paint and save the map.',
      ['tilesetCreator','Open Tileset Creator']],
    ['Add props and a player start', stageMap || stage
      ? 'Open the saved map, place scenery and mark blocked cells. Use a test avatar or choose a character with Idle and Walk clips.'
      : 'Save a map with 32×32 px tiles in Tileset Creator, then select it in the Asset Library.',
      ...(stageMap || stage ? [target(stage ? 'sceneEditorSaved:'+a.id : 'sceneEditor','Open Scene Editor')] : [])],
    ['Play your scene', stage
      ? 'Reopen this saved scene in Scene Editor, then download the Godot or Phaser ZIP.'
      : 'Save your scene in Scene Editor before exporting it to a game.',
      ...(stage ? [target('sceneEditorSaved:'+a.id,'Open saved scene')] : [])],
  ]
  if(path==='reference'){
    // Origin or reviewed lineage, not a mutable Library category, determines
    // whether this is an import/reference result worth guiding through export.
    const imported = isReferenceGuideAsset(a,s.p?.assets)
    const editable = imported && supportsDetailContrast(a,layer())
    return [
      ['Prepare reference image',
        'Choose a PNG or JPEG, check transparency, dimensions and the project palette in Preview, then save the editable sprite. Preparation may change colors and dimensions; it does not recover hidden parts.',
        ['referenceImport','Prepare reference image']],
      ['Review and edit reference', editable
        ? a.hasSelection
          ? 'A selection is ready. Choose the material tones to change, compare them, then save a separate editable copy. Reopen Quick start to continue.'
          : 'Drag over the target area on the canvas. Reopen Quick start to review material tones or use other Reference Studio tools.'
        : 'Select your imported static sprite and an unlocked raster layer in the Asset Library before editing.',
        ...(editable ? [target('referenceSelect','Select on canvas'), ...(a.hasSelection?[target('materialRamp','Material tones')]:[])] : []),
        ...(imported ? [target('referenceStudio','Reference Studio')] : [])],
      ['Export reference result', imported
        ? 'The selected reference sprite is the export target. Save the editable project to retain layers. In Export Center choose Reusable asset · PNG + JSON for the game.'
        : 'Select the imported reference sprite or its edited copy before exporting. Other assets will not be used here.',
        ...(imported ? [target('export','Open export center'), target('saveProjectFile','Save editable project')] : [])],
    ]
  }
  return [
    ['Choose a character source','Start with a ready-to-edit template or bring your own views. A flat PNG stays one layer.',
      ['customCharacter','Open Character Creator']],
    ['Make a short loop', character
      ? 'Draw one pose, duplicate the frame, and change the second pose. Give both frames the same tag and play the loop.'
      : 'Create a character first, or select a character from the Asset Library.',
      ...(character ? [target('animation','Open Animation')] : [])],
    ['Export a character draft', character
      ? 'Keep an editable project copy or export a draft sprite sheet. Check that the views and clips you need are ready before using it in a game.'
      : 'Select the character you want to export. Other assets will not be used here.',
      ...(character ? [target('export','Open export center')] : [])],
  ]
}

export function openGuide() {
  const modal=show('Quick start','circle-help',`
    <div class="pref-content guide-content">
      <header class="guide-hero">
        <p class="guide-kicker">${label('FIRST PROJECT')}</p>
        <h3>${label('What do you want to make?')}</h3>
        <p>${label('Pick one goal. Follow three steps and open the right tool when you need it.')}</p>
      </header>
      <div class="guide-secondary-links guide-direct">
        <button type="button" class="outline" data-guide-open="create">${label('Draw pixel art')}</button>
        <button type="button" class="outline" data-guide-open="referenceStudio">${label('Reference Studio')}</button>
      </div>
      <nav class="guide-paths" aria-label="${label('Choose a starting workflow')}">
        ${guidePaths.map(([id,icon,name,hint])=>`<button type="button" data-guide-path="${id}" aria-pressed="${id===selectedGuidePath}">
          <span class="guide-icon" aria-hidden="true">${I(icon)}</span><span><strong>${label(name)}</strong><small>${label(hint)}</small></span>
        </button>`).join('')}
      </nav>
      <section class="guide-selected" aria-labelledby="guide-path-title">
        <h3 id="guide-path-title" tabindex="-1"></h3>
        <p id="guide-reference-target" class="muted" hidden></p>
        <ol class="guide-steps"></ol>
      </section>
      <div class="guide-secondary">
        <button type="button" class="outline" data-guide-open="startHere">${label('Start here')}</button>
        <button type="button" class="outline" data-guide-open="forge">${I('sparkles')}${label('Open Create')}</button>
        <details class="guide-entry"><summary>${label('Shortcuts and automation')}</summary><div class="guide-secondary-links">
          ${B('settings:shortcuts','keyboard','Keyboard shortcuts','outline','Keyboard shortcuts')}
          <button type="button" class="outline" data-guide-open="tools">${I('cable')}${label('Open tool registry')}</button>
        </div></details>
      </div>
    </div>`)
  modal.classList.add('quick-start')
  const title=modal.querySelector('#guide-path-title')
  const list=modal.querySelector('.guide-steps')
  const region=modal.querySelector('.guide-selected')
  region.setAttribute('aria-live','polite')
  const nav=[...modal.querySelectorAll('[data-guide-path]')]
  let shownProject
  function showPath(id,reveal=false){
    selectedGuidePath=id
    shownProject=s.projectId
    title.textContent=t(guidePaths.find(([key])=>key===id)[2])
    const current=modal.querySelector('#guide-reference-target')
    current.hidden=id!=='reference'
    current.textContent=id==='reference'?(asset()?t('Current sprite: {name}',{name:asset().name}):t('No sprite open.')):''
    for(const b of nav)b.setAttribute('aria-pressed',String(b.dataset.guidePath===id))
    list.innerHTML=guideSteps(id).map(([heading,body,...actions],i)=>`<li><span class="guide-step-index" aria-hidden="true">0${i+1}</span><div>
      <h4>${label(heading)}</h4><p>${label(body)}</p>
      ${actions.length?`<div class="guide-step-actions">${actions.map(([key,name,assetId],j)=>`<button type="button" class="${i===0&&j===0?'primary':'outline'}" data-guide-open="${key}"${assetId?` data-guide-asset="${esc(assetId)}"`:''}>${label(name)}${I('arrow-right')}</button>`).join('')}</div>`:''}
      </div></li>`).join('')
    icons()
    // On a narrow screen the workflow cards consume the modal's first view.
    // Activating a path should reveal the instructions, not silently update
    // content below the fold; the other paths remain accessible by scrolling up.
    if(reveal&&matchMedia('(max-width:560px)').matches){
      title.focus({preventScroll:true})
      title.scrollIntoView({block:'start'})
    }
  }
  for(const b of nav)b.onclick=()=>showPath(b.dataset.guidePath,true)
  // Delegate only within this guide so replacing the dialog retains no old callbacks.
  modal.querySelector('.guide-content').addEventListener('click',event=>{
    const button=event.target.closest('[data-guide-open]')
    const target=button?.dataset.guideOpen
    if(!target)return
    if (button.dataset.guideAsset && (shownProject!==s.projectId || button.dataset.guideAsset!==asset()?.id)) {
      showPath(selectedGuidePath)
      return
    }
    modal.close()
    if (target === 'startHere') { openStartHere(); return }
    run(action(target))
  })
  showPath(selectedGuidePath)
  const heading=modal.querySelector('#guide-title')
  heading.tabIndex=-1
  heading.focus({preventScroll:true})
}
