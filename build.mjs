// node build.mjs       testa e compila o Rust, compacta tudo e monta dist/
// node build.mjs --web pula o Rust (mudanças só em app/)
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { tmpdir } from 'node:os'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const root = import.meta.dirname, app = join(root, 'app'), dist = join(root, 'dist')
// Diretórios curtos: o linker do Windows falha com caminhos acima de 260 caracteres.
const target = (n) => join(tmpdir(), 'treino-build-' + n)
const cargo = (args, dir) => new Promise((ok, fail) => {
  spawn('cargo', [...args, '--manifest-path', join(root, 'core/Cargo.toml'), '--target-dir', dir], { stdio: 'inherit' })
    .on('exit', (c) => (c ? fail(new Error(`cargo ${args[0]} falhou`)) : ok()))
})
if (!process.argv.includes('--web')) {
  await Promise.all([
    cargo(['test', '--quiet'], target('test')),
    cargo(['build', '--release', '--target', 'wasm32-unknown-unknown', '--quiet'], target('wasm')),
  ])
  copyFileSync(join(target('wasm'), 'wasm32-unknown-unknown/release/core_treino.wasm'), join(app, 'core.wasm'))
}

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist)
for (const f of ['core.wasm', 'fonts', 'icons', 'manifest.webmanifest']) cpSync(join(app, f), join(dist, f), { recursive: true })
const common = { minify: true, target: 'safari17.5', legalComments: 'none', logLevel: 'warning' }
await Promise.all([
  build({ ...common, entryPoints: [join(app, 'js/main.js')], bundle: true, format: 'esm', charset: 'utf8', outfile: join(dist, 'app.js') }),
  build({ ...common, entryPoints: [join(app, 'boot.js')], outfile: join(dist, 'boot.js') }),
  build({ ...common, entryPoints: [join(app, 'style.css')], outfile: join(dist, 'style.css') }),
])
writeFileSync(join(dist, 'index.html'), readFileSync(join(app, 'index.html'), 'utf8').replace('js/main.js', 'app.js').replace(/>\s*\n\s*</g, '><'))

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
const files = walk(dist).map((p) => relative(dist, p).replaceAll('\\', '/')).filter((f) => !f.endsWith('.txt')).sort()
const template = readFileSync(join(root, 'tools/sw.template.js'), 'utf8')
const hash = createHash('sha256').update(template)
let raw = 0, zip = 0
for (const f of files) {
  const b = readFileSync(join(dist, f))
  hash.update(f).update(b)
  raw += b.length; zip += /\.(png|woff2)$/.test(f) ? b.length : gzipSync(b).length
}
const version = hash.digest('hex').slice(0, 10)
// index.html já entra como './', e os ícones grandes só servem para instalar.
const cached = files.filter((f) => f !== 'index.html' && !f.endsWith('512.png'))
writeFileSync(join(dist, 'sw.js'), template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(['./', ...cached])))
console.log(`versão ${version}: ${files.length} arquivos, ${Math.round(raw / 1024)} KB, ${Math.round(zip / 1024)} KB no download`)
