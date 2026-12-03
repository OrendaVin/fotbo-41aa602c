// Syntax check for the files touched in this consistency pass (task 1/4).
// Bundles each source file with esbuild and prints the result — a component
// with a broken JSX tag or a missing import would fail here.
import { build } from 'esbuild'

const files = [
  'src/components/ui/StatusChip.jsx',
  'src/components/ui/ScrollTable.jsx',
  'src/features/admin/AdminApp.jsx',
  'src/features/admin/AdsOrdersPanel.jsx',
]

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
    console.log(`  ✓ ${file}`)
  } catch (error) {
    failed += 1
    console.log(`  ✗ ${file}`)
    for (const message of error.errors || []) {
      console.log(`      ${message.text} (${message.location?.file}:${message.location?.line})`)
    }
  }
}

console.log(failed ? `\n${failed} файл(ів) не збирається` : '\nУсі файли збираються')
process.exit(failed ? 1 : 0)
