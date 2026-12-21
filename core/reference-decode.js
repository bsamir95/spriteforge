import { Resvg } from '@resvg/resvg-js'
import { bitmap, check, decode } from './raster.js'

const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex')
const exifSignature = Buffer.from('Exif\0\0')
const limit = 2048

function bounded(width, height) {
  check(width > 0 && height > 0 && width <= limit && height <= limit,
    'Reference image dimensions must not exceed 2048 pixels per side')
}

function exifOrientation(segment) {
  // Only the main TIFF directory is consulted; ignore unsupported metadata
  // and never follow offsets outside the containing JPEG segment.
  if (segment.length < 14 || !segment.subarray(0, 6).equals(exifSignature)) return
  const tiff = segment.subarray(6)
  const byteOrder = tiff.toString('ascii', 0, 2)
  if (byteOrder !== 'II' && byteOrder !== 'MM') return
  const little = byteOrder === 'II'
  const word = offset => little ? tiff.readUInt16LE(offset) : tiff.readUInt16BE(offset)
  const dword = offset => little ? tiff.readUInt32LE(offset) : tiff.readUInt32BE(offset)
  if (word(2) !== 42) return
  const ifd = dword(4)
  if (ifd < 8 || ifd + 2 > tiff.length) return
  const count = word(ifd)
  if (ifd + 2 + count * 12 > tiff.length) return
  for (let i = ifd + 2; i < ifd + 2 + count * 12; i += 12) {
    if (word(i) !== 0x112 || word(i + 2) !== 3 || dword(i + 4) !== 1) continue
    const value = word(i+8)
    if (value >= 1 && value <= 8) return value
  }
}

function inspectJpeg(bytes) {
  let offset = 2, width, height, orientation, inScan = false, scans = 0
  const frameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf])
  while (offset < bytes.length) {
    if (inScan) {
      offset = bytes.indexOf(0xff, offset)
      if (offset < 0) break
    }
    check(bytes[offset++] === 0xff, 'Invalid JPEG marker')
    while (offset < bytes.length && bytes[offset] === 0xff) offset++
    const marker = bytes[offset++]
    // Byte stuffing and restart markers belong to entropy-coded scan data.
    if (inScan && (marker === 0 || (marker >= 0xd0 && marker <= 0xd7))) continue
    inScan = false
    if (marker === 0xd9) {
      check(scans && offset === bytes.length, 'JPEG must contain one complete image without trailing data')
      return { width, height, orientation: orientation ?? 1 }
    }
    check(marker >= 0xc0 && marker <= 0xfe && marker !== 0xd8 && marker !== 0xdc &&
      !(marker >= 0xd0 && marker <= 0xd7), 'Unsupported JPEG marker')
    check(offset + 2 <= bytes.length, 'Truncated JPEG header')
    const length = bytes.readUInt16BE(offset)
    check(length >= 2 && offset + length <= bytes.length, 'Truncated JPEG segment')
    const payload = bytes.subarray(offset + 2, offset + length)
    if (marker === 0xda) {
      check(width && height && ++scans <= 100, 'JPEG scan is missing dimensions or has too many passes')
      inScan = true
    }
    if (marker === 0xe1 && orientation === undefined) orientation = exifOrientation(payload)
    if (frameMarkers.has(marker)) {
      check((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && !width && payload.length >= 6 &&
        payload[0] === 8 && [1,3].includes(payload[5]) && payload.length === 6 + 3 * payload[5],
      'Use a baseline or progressive 8-bit RGB/grayscale JPEG')
      width = payload.readUInt16BE(3)
      height = payload.readUInt16BE(1)
      bounded(width, height)
    }
    offset += length
  }
  check(false, 'JPEG is missing a complete image scan')
}

function orient(image, turn) {
  if (turn === 1) return image
  const { w, h, data } = image
  const out = turn >= 5 ? bitmap(h, w) : bitmap(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let dx = x, dy = y
    switch (turn) {
      case 2: dx = w - 1 - x; break
      case 3: dx = w - 1 - x; dy = h - 1 - y; break
      case 4: dy = h - 1 - y; break
      case 5: dx = y; dy = x; break
      case 6: dx = h - 1 - y; dy = x; break
      case 7: dx = h - 1 - y; dy = w - 1 - x; break
      case 8: dx = y; dy = w - 1 - x; break
    }
    const from = (y * w + x) * 4
    data.copy(out.data, (dy * out.w + dx) * 4, from, from + 4)
  }
  return out
}

function renderJpeg(bytes, width, height) {
  // Reuse the already shipped local native decoder. The SVG is generated
  // internally from bounded numbers and base64; no caller SVG, URI or path.
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><image width="${width}" height="${height}" href="data:image/jpeg;base64,${bytes.toString('base64')}"/></svg>`
  const image = decode(new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng(), limit)
  check(image.w === width && image.h === height && image.data.every((byte, index) => index % 4 !== 3 || byte === 255),
    'Could not decode this JPEG reference')
  return image
}

export function decodeReference(bytes) {
  if (bytes.subarray(0, 8).equals(pngSignature)) {
    check(bytes.length >= 33 && bytes.toString('ascii', 12, 16) === 'IHDR', 'Choose a valid PNG reference')
    return { image: decode(bytes, limit), format: 'png', orientation: 1 }
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const { width, height, orientation } = inspectJpeg(bytes)
    return { image: orient(renderJpeg(bytes, width, height), orientation), format: 'jpeg', orientation }
  }
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP')
    check(false, 'WebP is not supported by the local decoder yet; convert the reference to PNG first')
  check(false, 'Choose a valid PNG or JPEG reference')
}
