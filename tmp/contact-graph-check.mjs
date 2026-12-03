// Граф застосунку (без CSS) збирається — жодного зламаного імпорту чи синтаксису.
import { build } from 'esbuild'
const result = await build({
  entryPoints: ['src/app/App.jsx'],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  loader: { '.js': 'jsx' },
  logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' },
})
console.log('зібрано байт:', result.outputFiles[0].contents.length)
