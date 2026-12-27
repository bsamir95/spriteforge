import { bitmap, blit, get, set, bounds, region, resize, png, check } from './raster.js'
import { zipSync, strToU8 } from 'fflate'
import gifenc from 'gifenc'
import { crc32 } from 'node:zlib'
import { frameGameMetadata } from './game-metadata.js'

export function pack(
  inputs,
  { columns = 0, padding = 0, extrude = 0, trim = false, scale = 1, atlas = false } = {},
) {
  check(inputs.length, 'Nothing to pack')
  const margin = padding + extrude
  const items = inputs.map(({ asset, frame, image, cel }) => {
    const box = (trim && bounds(image)) || { x: 0, y: 0, w: image.w, h: image.h }
    const { x, y, w, h } = box
    return {
      image: trim ? region(image, x, y, w, h) : image,
      meta: {
        ...(cel === undefined ? {} : { cel }),
        id: asset.id,
        name: asset.name,
        frame,
        duration: asset.frames[frame].duration,
        tag: asset.frames[frame].tag,
        event: asset.frames[frame].event,
        anchor: asset.anchor,
        pivot: asset.pivot,
        collision: asset.collision,
        ...frameGameMetadata(asset, frame),
        nineSlice: asset.nineSlice,
        sourceSize: [image.w, image.h],
        trim: [x, y, w, h],
        rotated: false,
      },
    }
  })
  let maxW = Math.max(...items.map((i) => i.image.w)) + 2 * margin,
    maxH = Math.max(...items.map((i) => i.image.h)) + 2 * margin
  let cols = Math.min(items.length, columns || Math.ceil(Math.sqrt(items.length)))
  let width = cols * maxW,
    height = Math.ceil(items.length / cols) * maxH
  if (atlas) {
    items.sort((a, b) => b.image.h - a.image.h)
    let target = Math.max(
      maxW,
      Math.ceil(
        Math.sqrt(items.reduce((n, i) => n + (i.image.w + margin * 2) * (i.image.h + margin * 2), 0)),
      ),
    )
    let x = 0,
      y = 0,
      row = 0
    width = 0
    for (let i of items) {
      let w = i.image.w + margin * 2,
        h = i.image.h + margin * 2
      if (x + w > target) {
        x = 0
        y += row
        row = 0
      }
      i.x = x
      i.y = y
      x += w
      row = Math.max(row, h)
      width = Math.max(width, x)
    }
    height = y + row
  }
  check(width * height * scale * scale <= 16777216, 'Atlas exceeds 16 megapixels')
  let out = bitmap(width, height)
  items.forEach(({ image: b, meta, x, y }, i) => {
    let u = (x ?? (i % cols) * maxW) + margin,
      v = (y ?? Math.floor(i / cols) * maxH) + margin
    blit(out, b, u, v)
    if (extrude)
      for (let dy = -extrude; dy < b.h + extrude; dy++)
        for (let dx = -extrude; dx < b.w + extrude; dx++) {
          if (dx >= 0 && dy >= 0 && dx < b.w && dy < b.h) continue
          set(
            out,
            u + dx,
            v + dy,
            get(b, Math.min(b.w - 1, Math.max(dx, 0)), Math.min(b.h - 1, Math.max(dy, 0))),
          )
        }
    meta.rect = [u, v, b.w, b.h].map((n) => n * scale)
  })
  return {
    image: resize(out, width * scale, height * scale),
    metadata: {
      width: width * scale,
      height: height * scale,
      scale,
      padding,
      extrude,
      frames: items.map((i) => i.meta),
    },
  }
}
export function gif(inputs, scale, loop = true) {
  let encoder = gifenc.GIFEncoder()
  for (let { image, asset, frame } of inputs) {
    let b = resize(image, image.w * scale, image.h * scale)
    // gifenc 1.x constructs a Uint32Array from .buffer, ignoring the
    // RGBA view's byteOffset/byteLength. Warm render-cache copies may be
    // pooled Buffer views; give the encoder the exact raster window.
    const rgba = b.data.byteOffset === 0 && b.data.byteLength === b.data.buffer.byteLength
      ? b.data : Uint8Array.from(b.data)
    let palette = gifenc.quantize(rgba, 255, { format: 'rgb444' })
    let pixels = gifenc.applyPalette(rgba, palette, 'rgb444')
    const transparentIndex = palette.length
    palette.push([0, 0, 0])
    for (let i = 0; i < pixels.length; i++) if (b.data[4 * i + 3] < 128) pixels[i] = transparentIndex
    encoder.writeFrame(pixels, b.w, b.h, {
      palette,
      delay: asset.frames[frame].duration,
      transparent: true,
      transparentIndex,
      dispose: 2,
      repeat: loop ? 0 : -1,
    })
  }
  encoder.finish()
  return Buffer.from(encoder.bytes())
}
function u32(...numbers) {
  let buf = Buffer.alloc(4 * numbers.length)
  numbers.forEach((n, i) => buf.writeUInt32BE(n, 4 * i))
  return buf
}
function chunk(type, data) {
  let body = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([u32(data.length), body, u32(crc32(body))])
}
// Full-frame APNG with source replacement keeps transparent pixels and millisecond durations.
export function apng(inputs, scale, loop = true) {
  let seq = 0,
    chunks = []
  for (let [index, { asset, frame, image }] of inputs.entries()) {
    let b = resize(image, image.w * scale, image.h * scale),
      file = png(b)
    if (!index) chunks.push(file.subarray(0, 33), chunk('acTL', u32(inputs.length, loop ? 0 : 1)))
    let delay = Buffer.alloc(6)
    delay.writeUInt16BE(asset.frames[frame].duration)
    delay.writeUInt16BE(1000, 2)
    chunks.push(chunk('fcTL', Buffer.concat([u32(seq++, b.w, b.h, 0, 0), delay])))
    for (let pos = 33; pos < file.length;) {
      let len = file.readUInt32BE(pos),
        end = pos + 12 + len
      if (file.toString('ascii', pos + 4, pos + 8) === 'IDAT') {
        chunks.push(
          index
            ? chunk('fdAT', Buffer.concat([u32(seq++), file.subarray(pos + 8, end - 4)]))
            : file.subarray(pos, end),
        )
      }
      pos = end
    }
  }
  chunks.push(chunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(chunks)
}
export const jsonFile = (data) => strToU8(JSON.stringify(data, null, 2))
export const zip = (files, options = {}) => Buffer.from(zipSync(files, { level: 1, ...options }))
