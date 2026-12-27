import { t as translate } from './i18n.js'
import {supportsMaterialCourses,openMaterialBrush} from './material-courses-panel.js'

export function supportsPixelEffects(asset, layer) {
  if (!layer || !asset || asset.frames.length !== 1 || asset.skeleton || asset.rigs?.length ||
      asset.directionSet || asset.styleFamily || asset.tileset || asset.grid ||
      asset.width > 1024 || asset.height > 1024 || asset.layers.some(({ attachment }) => attachment) ||
      layer.vector || layer.hasMask || layer.x || layer.y || !layer.visible || layer.opacity <= 0) return false
  const { cel, ...overrides } = asset.frames[0].overrides[layer.id] ?? {}
  return !cel && !Object.keys(overrides).length
}

export function openPixelEffects({ asset, layer, api, change, t = translate, palette = [], projectPalette = palette, sameProject }) {
  const el = (tag, value) => {
    const node = document.createElement(tag)
    if (value !== undefined) node.textContent = value
    return node
  }
  const dialog = el('dialog')
  dialog.style.cssText = 'width:min(520px,92vw);max-height:85vh;overflow:auto'
  const title = t('Pixel effects')
  dialog.setAttribute('aria-label', title)
  const work = el('section'), buttons = el('p'), pictures = el('div')
  pictures.style.cssText = 'display:flex;flex-wrap:wrap;gap:.8em'
  const status = el('p')
  status.setAttribute('role', 'status')
  const field = (label, node) => {
    const wrap = el('label', t(label) + ' ')
    wrap.className = 'control'
    wrap.append(node)
    return wrap
  }
  const select = (options, value) => {
    const node = el('select')
    for (const [id, text] of options) node.append(new Option(t(text), id))
    if (value) node.value = value
    return node
  }
  const type = select([['outline', '1 px contour'], ['project-outline', 'Project contour'], ['shade', 'Interior directional shade'], ['shadow', 'Offset shadow'], ...(asset.width<=512&&asset.height<=512&&!asset.sceneStage&&!asset.tilemap?[['ground-shadow','Ground shadow companion']]:[])])
  const light = select([['top-left', 'Top left'], ['top', 'Top'], ['top-right', 'Top right'], ['left', 'Left'],
    ['right', 'Right'], ['bottom-left', 'Bottom left'], ['bottom', 'Bottom'], ['bottom-right', 'Bottom right']], 'top-left')
  const ink = palette.length ? select(palette.map((value) => [value, value])) : el('input')
  if (!palette.length) { ink.type = 'color'; ink.value = '#33293d' }
  const number = (value, min, max) => {
    const node = el('input')
    Object.assign(node, { type: 'number', value, min, max, step: '1', required: true })
    return node
  }
  const depth = number(2, 1, 8), dx = number(1, -8, 8), dy = number(1, -8, 8), dither = el('input')
  dither.type = 'checkbox'
  const shadeFields = el('div'), offsetFields = el('div'), groundFields = el('div')
  const groundLight=select([['top-left','Top left'],['top','Top'],['top-right','Top right'],['left','Left'],['right','Right'],['bottom-left','Bottom left'],['bottom','Bottom'],['bottom-right','Bottom right']],'top-left')
  const profile=select([['upright','Upright object'],['low-profile','Low object on ground']],'low-profile')
  const groundHeight=number(5,1,128), groundOpacity=number(70,1,255)
  const ax=number(Math.round((asset.anchor?.[0]??.5)*asset.width),0,asset.width), ay=number(Math.round((asset.anchor?.[1]??1)*asset.height),0,asset.height)
  groundFields.append(el('p',t('Uses the full visible asset. Author its height and contact anchor; creates an independent editable shadow. Not physical relighting.')),field('Object profile',profile),field('Light direction',groundLight),field('Estimated height (px)',groundHeight),field('Ground anchor X',ax),field('Ground anchor Y',ay),field('Shadow opacity (1–255)',groundOpacity))
  shadeFields.append(field('Light direction', light), field('Shade depth (px)', depth), field('Dither inner transition', dither))
  offsetFields.append(field('X offset', dx), field('Y offset', dy))
  const button = (text, callback) => {
    const node = el('button', t(text))
    node.type = 'button'
    node.onclick = callback
    return node
  }
  const inkField = field('Color', ink)
  const contourDetails = el('p', t('Use the current project outline color and width (1–4 px only).'))
  let approved
  const clear = () => {
    inkField.hidden = type.value === 'project-outline'
    contourDetails.hidden = type.value !== 'project-outline'
    shadeFields.hidden = type.value !== 'shade'
    offsetFields.hidden = type.value !== 'shadow'
    groundFields.hidden = type.value !== 'ground-shadow'
    commit.textContent=t(type.value==='ground-shadow'?'Create shadow companion':'Create effect copy')
    approved = null
    commit.disabled = true
    status.textContent = ''
    pictures.replaceChildren()
  }
  const safe = async (fn) => {
    if (work.inert) return
    work.inert = true
    try { await fn() } catch (error) { status.textContent = t(error?.message ?? String(error)) }
    finally { work.inert = false }
  }
  const args = () => ({
    assetId: asset.id, layerId: layer.id, effect: type.value === 'project-outline' ? { type: 'outline', source: 'project' } : {
      type: type.value, color: ink.value,
      ...(type.value === 'shade' ? { light: light.value, depth: depth.valueAsNumber, dither: dither.checked } : {}),
      ...(type.value === 'shadow' ? { dx: dx.valueAsNumber, dy: dy.valueAsNumber } : {}),
      ...(type.value==='ground-shadow'?{light:groundLight.value,profile:profile.value,height:groundHeight.valueAsNumber,opacity:groundOpacity.valueAsNumber,sourceAnchor:[ax.valueAsNumber,ay.valueAsNumber]}:{})
    },
  })
  const preview = button('Preview effect', () => safe(async () => {
    clear()
    const active = type.value === 'shade' ? [depth] : type.value === 'shadow' ? [dx, dy] : type.value==='ground-shadow'?[groundHeight,groundOpacity,ax,ay]:[]
    if (!active.every((node) => node.reportValidity())) return
    const request = args()
    const { result, version } = await api('pixel_effect.preview', request)
    if (!dialog.open) return
    for (const [key, name] of [['before', result.groundShadow?'Original asset':'Original layer'], ['after', result.groundShadow?'Ground shadow context preview':'Effect preview']]) {
      const figure = el('figure')
      figure.style.margin = '0'
      const image = el('img')
      image.src = 'data:image/png;base64,' + result[key]
      image.alt = t(name)
      image.style.cssText = 'width:clamp(90px,24vw,172px);image-rendering:pixelated;background:#777'
      figure.append(image, el('figcaption', t(name)))
      pictures.append(figure)
    }
    const notes=[]
    if(result.groundShadow)notes.push(t('Shadow-only companion: {width} × {height} native px. Align anchors in the scene.',result.groundShadow))
    if(result.contour)notes.push(t('Project contour: {width} px, {color}', result.contour))
    if(result.previewSize&&!result.previewSize.fullResolution)
      notes.push(t(result.groundShadow?'Preview reduced to {width} × {height}; the shadow remains native size.':'Preview reduced to {width} × {height}; the copy keeps the original dimensions.',result.previewSize))
    if (result.changed) {
      approved = { ...request, expectedVersion: version }
      commit.disabled = false
    } else notes.push(t('The effect does not change any pixels'))
    status.textContent=notes.join(' · ')
  }))
  const commit = button('Create effect copy', () => safe(async () => {
    if (!approved) return
    try {
      await change('pixel_effect.apply', approved, true)
      dialog.close()
    } catch (error) {
      clear()
      throw error
    }
  }))
  commit.className = 'primary'
  buttons.append(preview, commit)
  work.append(field('Effect', type), inkField, contourDetails, shadeFields, offsetFields,groundFields, buttons, pictures)
  work.addEventListener('input', clear)
  work.addEventListener('change', clear)
  dialog.append(el('h2', title), el('p', layer.name),
    el('p', t('Layer effects use the selected layer. Ground shadow uses the visible asset. The original stays unchanged.')),
    work, status, ...(supportsMaterialCourses(asset,layer) && projectPalette.length>=2 ? [
      ...(asset.hasSelection? [['courses','Material courses'],...(projectPalette.length>=3?[['foliage','Foliage clusters'],...(projectPalette.length>=4?[['stone','Stone facets']]:[])]:[])].map(([brush,title])=>button(title,()=>{dialog.close();openMaterialBrush({asset,layer,api,change,palette:projectPalette,t,sameProject,brush})})): [el('p',t('Select the material area on the canvas first')+' · '+t('Material courses')+' · '+t('Foliage clusters')+' · '+t('Stone facets'))])
    ] : []), button('Close', () => dialog.close()))
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  document.body.append(dialog)
  clear()
  dialog.showModal()
}
