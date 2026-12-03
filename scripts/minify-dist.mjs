// Production build, step 2 of 2 — minify what step 1 rendered.
//
// Runs in its own short-lived process (see scripts/render.mjs for why), so the
// memory used by minification is never added to the memory the render needed.
// The minifier and its options are the ones Vite itself uses: esbuild, esnext
// target, ESM output, utf-8 charset.
import { readdir, readFile, writeFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { transform } from 'esbuild'

const DIR = 'dist/assets'

const minify = async (code, loader) => {
  const result = await transform(code, {
    loader,
    minify: true,
    target: 'esnext',
    format: loader === 'js' ? 'esm' : undefined,
    // Keep the licence notices (React, React Router) — esbuild collects them at
    // the end of the file, exactly as it does inside `vite build`.
    legalComments: 'eof',
    charset: 'utf8',
  })
  return result.code
}

let saved = 0
const names = await readdir(DIR)

for (const name of names) {
  const path = join(DIR, name)
  const loader = name.endsWith('.js') ? 'js' : name.endsWith('.css') ? 'css' : null
  if (!loader) continue

  const before = (await stat(path)).size
  const source = await readFile(path, 'utf8')
  const output = await minify(source, loader)
  await writeFile(path, output)

  const after = Buffer.byteLength(output)
  saved += before - after
  console.log(`dist/assets/${name}  ${(before / 1024).toFixed(2)} kB → ${(after / 1024).toFixed(2)} kB`)
}

console.log(`minified ${names.length} files, saved ${(saved / 1024).toFixed(0)} kB`)
