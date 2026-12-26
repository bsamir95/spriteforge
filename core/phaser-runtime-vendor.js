// The installed studio only needs the pinned, unmodified Phaser browser
// distribution and its upstream license, not the complete npm development
// package. Return fresh buffers so individual exports cannot mutate a cache.
import { readFileSync } from 'node:fs'

let vendor
export function phaserVendor() {
  vendor ??= {
    script: readFileSync(new URL('./vendor/phaser/phaser.min.js', import.meta.url)),
    license: readFileSync(new URL('./vendor/phaser/LICENSE.md', import.meta.url)),
  }
  return { script: Buffer.from(vendor.script), license: Buffer.from(vendor.license) }
}
