import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, dirname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8' }
const server = createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname)
    const path = resolve(root, '.' + (name === '/' ? '/index.html' : name))
    if (!path.startsWith(root + sep) || !types[extname(path)]) {
      res.writeHead(404).end()
      return
    }
    const data = await readFile(path)
    res.writeHead(200, { 'Content-Type':types[extname(path)], 'Cache-Control':'no-store' }).end(data)
  } catch {
    res.writeHead(404).end()
  }
})
server.listen(Number(process.env.PORT || 0), '127.0.0.1', () => {
  console.log('http://127.0.0.1:' + server.address().port + '/')
})
