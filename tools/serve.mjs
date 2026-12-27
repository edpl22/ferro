// Servidor local: node tools/serve.mjs [porta] [pasta]   (pasta: app, o padrão, ou dist)
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
const app = join(import.meta.dirname, '..', process.argv[3] || 'app')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2' }
const port = Number(process.argv[2]) || 4173
createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\]|\.\.)+/, '') || 'index.html'
  try {
    const body = await readFile(join(app, path))
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body)
  } catch { res.writeHead(404).end('não encontrado') }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
