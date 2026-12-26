import {assetMatches} from '../core/library-search.js'
export {assetMatches}

// Update the visibility of existing rows, never recreate or disable their
// checkboxes. This makes narrowing/clearing the search non-destructive, even
// when a checked asset is outside the current search.
export function bindAssetPickerSearch({input, status, items, list, t}) {
  const refresh = () => {
    let visible = 0, hiddenSelected = 0
    for (const {asset, row, box} of items) {
      const match = assetMatches(asset, input.value, t(asset.category))
      row.hidden = !match
      if (match) visible++
      else if (box.checked) hiddenSelected++
    }
    status.textContent = t('{visible} of {total} assets', {visible, total:items.length})
      + (hiddenSelected ? ' · ' + t('Selected outside search: {count}', {count:hiddenSelected}) : '')
  }
  input.addEventListener('input', () => {
    refresh()
    list.scrollTop = 0
  })
  // Enter in a search field is a query action, not export approval.
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) event.preventDefault()
  })
  refresh()
  return refresh
}
