const clamp = (value, low, high) => Math.max(low, Math.min(high, value))

// Canvas pixels are centered at n + 0.5 in CSS, but an axis coordinate
// names the integer pixel center (or the half-unit gap between centers).
export function mirrorGuidePercent(value, count) {
  return 100 * clamp((value + 0.5) / count, 0, 1)
}
export function mirrorGuideValue(relativeCss, cssSize, count) {
  return relativeCss * count / cssSize - 0.5
}
export function onCanvasAxis(value, count) {
  return clamp(Math.round(value * 2) / 2, 0, count - 1)
}

export function bindMirrorGuides({ board, container, describe, setValue, t }) {
  let drag = null
  const buttons = [...container.querySelectorAll('[data-mirror-axis]')]
  function render() {
    let visible = 0
    for (const button of buttons) {
      const axis = button.dataset.mirrorAxis, view = describe(axis)
      const guide = button.parentElement
      guide.hidden = !view
      if (!view) continue
      visible++
      const { value, count, automatic } = view
      const outside = value < 0 || value > count - 1
      guide.style.setProperty('--guide-pos', mirrorGuidePercent(value, count) + '%')
      guide.classList.toggle('outside', outside)
      button.title = t('Drag to move the mirror axis. Arrow keys adjust; Enter centers.')
      button.setAttribute('aria-label', t(axis === 'x' ? 'Vertical mirror guide' : 'Horizontal mirror guide'))
      button.setAttribute('aria-valuemin', Math.min(0, value))
      button.setAttribute('aria-valuemax', Math.max(count - 1, value))
      button.setAttribute('aria-valuenow', value)
      button.setAttribute('aria-valuetext', t(automatic ? 'Centered at {position}' : 'Position {position}', { position: value }))
    }
    container.hidden = visible === 0
  }
  const coordinate = (event, axis, count) => {
    const r = board.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) return null
    return axis === 'x'
      ? mirrorGuideValue(event.clientX - r.left, r.width, count)
      : mirrorGuideValue(event.clientY - r.top, r.height, count)
  }
  function end(button, revert) {
    if (!drag || drag.button !== button) return
    const current = drag
    drag = null
    button.classList.remove('moving')
    if (revert && describe(current.axis)?.context === current.context)
      setValue(current.axis, current.initial)
    if (button.hasPointerCapture(current.pointer)) button.releasePointerCapture(current.pointer)
  }
  for (const button of buttons) {
    const axis = button.dataset.mirrorAxis
    button.addEventListener('pointerdown', (event) => {
      event.stopPropagation()
      const view = describe(axis)
      if (!view || !event.isPrimary || event.button !== 0 || drag) return
      const at = coordinate(event, axis, view.count)
      if (at === null) return
      event.preventDefault()
      button.focus({ preventScroll: true })
      const start = onCanvasAxis(view.value, view.count)
      drag = { button, axis, pointer: event.pointerId, context: view.context,
        initial: view.automatic ? undefined : view.value, start: event[axis === 'x' ? 'clientX' : 'clientY'],
        offset: start - at }
      button.setPointerCapture(event.pointerId)
      button.classList.add('moving')
    })
    button.addEventListener('pointermove', (event) => {
      if (drag?.button !== button || drag.pointer !== event.pointerId) return
      event.stopPropagation()
      const view = describe(axis)
      if (!view || view.context !== drag.context) return end(button, false)
      if (event[axis === 'x' ? 'clientX' : 'clientY'] === drag.start && !drag.moved) return
      const at = coordinate(event, axis, view.count)
      if (at === null) return
      drag.moved = true
      setValue(axis, onCanvasAxis(at + drag.offset, view.count))
    })
    button.addEventListener('pointerup', (event) => {
      if (drag?.button === button && drag.pointer === event.pointerId) {
        event.stopPropagation()
        end(button, false)
      }
    })
    button.addEventListener('pointercancel', (event) => {
      if (drag?.button === button && drag.pointer === event.pointerId) {
        event.stopPropagation()
        end(button, true)
      }
    })
    button.addEventListener('lostpointercapture', () => end(button, true))
    button.addEventListener('keydown', (event) => {
      const view = describe(axis)
      if (!view) return
      const { key } = event
      const direction = axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown']
      if (![...direction, 'Home', 'End', 'Enter', 'Escape'].includes(key)) return
      if (key === 'Escape' && drag?.button !== button) return
      event.stopPropagation()
      event.preventDefault()
      if (key === 'Escape') return end(button, true)
      if (drag) return
      if (key === 'Enter') return setValue(axis, undefined)
      if (key === 'Home') return setValue(axis, 0)
      if (key === 'End') return setValue(axis, view.count - 1)
      const step = event.shiftKey ? 1 : 0.5
      setValue(axis, onCanvasAxis(view.value + (key === direction[0] ? -step : step), view.count))
    })
  }
  return { render, get dragging() { return Boolean(drag) } }
}
