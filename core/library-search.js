// Search catalog metadata without changing names, tags, categories or asset IDs.
// Unicode folding supports ordinary Azerbaijani keyboard variants (e.g.
// "das ev temir" for "Daş ev · Təmir edilmiş"). The query is a conjunction
// of independent partial words, so ordering and punctuation are not required.
function folded(value) {
  return String(value ?? '').toLowerCase().normalize('NFKD')
    .replace(/\p{M}/gu, '').replaceAll('ı', 'i').replaceAll('ə', 'e')
}
const words = value => folded(value).match(/[\p{L}\p{N}]+/gu) ?? []

export function assetMatches(asset, query, categoryLabel = asset.category) {
  const q = String(query ?? '').trim()
  if (!q) return true
  const haystack = folded([asset.name, asset.category, categoryLabel, ...(asset.tags ?? [])].join(' '))
  const terms = words(q)
  // A filter consisting solely of punctuation retains literal-search behavior.
  return terms.length ? terms.every(term => haystack.includes(term)) : haystack.includes(folded(q))
}
