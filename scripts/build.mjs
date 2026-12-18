import { build } from 'esbuild'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'

const port = Number(process.env.PORT || 4273)
const libraries = [
  'react',
  'react-dom',
  'scheduler',
  'lucide-react',
  'three',
  '@fontsource/bodoni-moda',
  '@fontsource-variable/inter',
]
const notices = (
  await Promise.all(
    libraries.map(
      async (name) => name + '\n' + (await readFile(join('node_modules', name, 'LICENSE'), 'utf8')),
    ),
  )
).join('\n\n')

async function render() {
  const { outputFiles } = await build({
    entryPoints: ['src/app.jsx'],
    bundle: true,
    write: false,
    outfile: 'dist/shift.js',
    target: ['safari16', 'chrome110', 'firefox114'],
    format: 'iife',
    jsx: 'automatic',
    minify: true,
    legalComments: 'inline',
    loader: { '.woff2': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const pick = (ext) => outputFiles.find((f) => f.path.endsWith(ext)).text
  return (await readFile('src/shell.html', 'utf8'))
    .replace('/* styles */', () => pick('.css'))
    .replace('/* script */', () => pick('.js'))
    .replace('<!-- notices -->', () => '<!--\n' + notices.replaceAll('-->', '-- >') + '\n-->')
}

if (process.argv.includes('--serve')) {
  createServer(async (request, response) => {
    if (!['/', '/index.html'].includes(request.url.split('?')[0])) {
      response.writeHead(404).end()
      return
    }
    try {
      const page = await render()
      response
        .writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        .end(page)
    } catch (err) {
      console.error(err)
      response.writeHead(500, { 'Content-Type': 'text/plain' }).end(String(err))
    }
  }).listen(port, '127.0.0.1', () => console.log('Night Shift · http://127.0.0.1:' + port))
} else {
  const html = await render()
  await mkdir('dist', { recursive: true })
  await writeFile('dist/index.html', html)
  console.log('Built dist/index.html (' + Math.ceil(Buffer.byteLength(html) / 1024) + ' KiB, standalone)')
}
