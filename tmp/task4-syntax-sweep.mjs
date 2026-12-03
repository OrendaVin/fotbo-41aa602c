// Syntax sweep after the token pass: every .jsx of src is bundled once.
// A broken tag or a lost import fails here, before the project build.
import { build } from 'esbuild'
import { readdirSync } from 'fs'

const walk = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) walk(path, out)
    else if (entry.name.endsWith('.jsx')) out.push(path)
  }
  return out
}

const files = walk('src')
let failed = 0
for (const file of files) {
  try {
    await build({
      entryPoints: [file],
      bundle: true,
      write: false,
      format: 'esm',
      jsx: 'automatic',
      loader: { '.js': 'jsx', '.jsx': 'jsx' },
      logLevel: 'silent',
      external: ['react', 'react-dom', 'react-router-dom', 'react/jsx-runtime'],
    })
  } catch (error) {
    failed += 1
    console.log(`  ✗ ${file}`)
    for (const message of error.errors || []) console.log(`      ${message.text}`)
  }
}
console.log(failed ? `\n${failed} з ${files.length} файлів не зібрались` : `\nУсі ${files.length} файлів зібрались`)
process.exit(failed ? 1 : 0)
