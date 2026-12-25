import { existsSync } from 'node:fs'

// An extracted source preview intentionally omits the historical workspace
// fixtures. Do not report missing bundled data as a product regression, and
// do not quietly substitute a smaller suite for the full `npm test` command.
if (!existsSync('.git') && existsSync('SOURCE-FILES.json')) {
  console.error('This is the curated SpriteForge source preview, not the full Git checkout.')
  console.error('Run npm run test:source for its bundled regression tests, or use the full Git checkout for npm test.')
  process.exitCode = 1
}
