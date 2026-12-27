// The catalog can contain hundreds of native assets. Keep cards keyed by the
// current project + asset ID, not by the current search results. Selection,
// metadata changes, and ink edits must not rebuild unrelated cards or images.
const catalogs = new WeakMap()

function setAttribute(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value)
}
function setText(node, value) {
  if (node.textContent !== value) node.textContent = value
}
function setClass(node, name, enabled) {
  if (node.classList.contains(name) !== enabled) node.classList.toggle(name, enabled)
}

function createCard(document, id, makeStar) {
  const card = document.createElement('div')
  card.className = 'asset'
  card.draggable = true
  card.tabIndex = 0
  card.dataset.id = id
  card.dataset.do = 'open:' + id
  const thumb = document.createElement('div')
  thumb.className = 'thumb'
  const img = document.createElement('img')
  img.loading = 'lazy'
  img.draggable = false
  img.alt = ''
  const star = document.createElement('button')
  star.type = 'button'
  star.className = 'tiny star'
  star.dataset.do = 'favorite:' + id
  // The existing Lucide star SVG is created once. Do not leave a
  // data-lucide placeholder on it: global icons() would replace it repeatedly.
  star.append(makeStar())
  thumb.append(img, star)
  const label = document.createElement('span')
  label.className = 'cut'
  card.append(thumb, label)
  return { card, img, star, label }
}

function updateCard(entry, asset, selectedId, preview, favoriteLabel) {
  const { card, img, star, label } = entry
  setClass(card, 'selected', asset.id === selectedId)
  setAttribute(card, 'title', asset.name + ' · ' + asset.width + ' × ' + asset.height)
  setText(label, asset.name)
  setClass(star, 'on', !!asset.favorite)
  setAttribute(star, 'title', favoriteLabel)
  setAttribute(star, 'aria-label', favoriteLabel)
  // The existing URL contains the per-asset previewKey, so raster edits
  // refresh this image while metadata-only edits keep its exact DOM and src.
  setAttribute(img, 'src', preview(asset.id))
}

function reconcileChildren(container, desired) {
  const children = [...container.children]
  if (children.length === desired.length && children.every((n, i) => n === desired[i])) return
  const top = container.scrollTop
  const focused = container.contains(container.ownerDocument.activeElement)
    ? container.ownerDocument.activeElement : null
  const keep = new Set(desired)
  for (const child of children) if (!keep.has(child)) child.remove()
  let cursor = container.firstElementChild
  for (const node of desired) {
    if (node === cursor) cursor = cursor.nextElementSibling
    else container.insertBefore(node, cursor)
  }
  if (focused && container.contains(focused) && container.ownerDocument.activeElement !== focused)
    focused.focus({ preventScroll: true })
  if (container.scrollTop !== top) container.scrollTop = top
}

export function renderAssetCards(container, {
  projectId, assets, items, selectedId, preview, favoriteLabel, emptyLabel, makeStar,
}) {
  let state = catalogs.get(container)
  const projectChanged = state?.projectId !== projectId
  const previousScroll = projectChanged && state ? container.scrollTop : 0
  if (!state || projectChanged) {
    state = { projectId, cards: new Map(), empty: null }
    catalogs.set(container, state)
    // Imported copies can share asset IDs. Nodes and cached URLs from a
    // different project must never carry over into the new project.
    container.replaceChildren()
  }
  const liveIds = new Set(assets.map(asset => asset.id))
  for (const [id, entry] of state.cards) {
    if (!liveIds.has(id)) {
      entry.card.remove()
      state.cards.delete(id)
    }
  }
  const desired = items.map(asset => {
    let entry = state.cards.get(asset.id)
    if (!entry) {
      entry = createCard(container.ownerDocument, asset.id, makeStar)
      state.cards.set(asset.id, entry)
    }
    updateCard(entry, asset, selectedId, preview, favoriteLabel)
    return entry.card
  })
  if (!desired.length) {
    if (!state.empty) {
      state.empty = container.ownerDocument.createElement('small')
      state.empty.style.cssText = 'grid-column:1/-1;text-align:center'
    }
    setText(state.empty, emptyLabel)
    desired.push(state.empty)
  }
  reconcileChildren(container, desired)
  // Replacing a project's nodes must not alter the existing viewport behavior.
  // The browser clamps a previous offset if the new catalog is shorter.
  if (projectChanged && previousScroll) container.scrollTop = previousScroll
}
