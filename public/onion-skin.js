// Timeline positions are distinct from source frame indices. Never wrap around a
// clip, and never layer a repeated copy of the current or a neighboring frame.
export function onionNeighbors(sequence, position, previous, next) {
  if (position < 0 || position >= sequence.length) return []
  const current = sequence[position]
  const unique = new Map()
  for (const [side, count, step] of [['previous', previous, -1], ['next', next, 1]]) {
    for (let distance = 1; distance <= count; distance++) {
      const frame = sequence[position + step * distance]
      if (frame === undefined || frame === current) continue
      if (unique.has(frame) && unique.get(frame).distance <= distance) continue
      unique.set(frame, { frame, side, distance })
    }
  }
  return [...unique.values()].sort((first, second) => second.distance - first.distance)
}

export function onionPreferences(value) {
  const integer = (n, fallback, max) => Number.isInteger(n) ? Math.max(0, Math.min(max, n)) : fallback
  return { previous: integer(value?.previous, 1, 3), next: integer(value?.next, 1, 3),
    opacity: integer(value?.opacity, 35, 100) }
}

export function drawOnion(container, ghosts, opacity, urlFor) {
  const layers = opacity > 0 ? ghosts.map(({ frame, side, distance }) =>
    ({ frame, side, opacity: opacity / (100 * distance), url: urlFor(frame) })) : []
  const key = JSON.stringify(layers)
  if (container.dataset.key === key) return
  container.dataset.key = key
  container.replaceChildren(...layers.map(({ frame, side, opacity, url }) => {
    const layer = document.createElement('div')
    layer.className = 'onion-ghost onion-' + side
    layer.dataset.frame = frame
    layer.style.maskImage = `url("${url}")`
    layer.style.opacity = opacity
    return layer
  }))
}
