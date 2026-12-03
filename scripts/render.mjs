// Production build, step 1 of 2 — render the bundle.
//
// The container this project builds in is capped at 512 MB, and the app's
// module graph is big enough that rendering it *and* minifying it in the same
// process peaks at ~490 MB: the kernel kills the build at exactly the point the
// log says «rendering chunks». Splitting the work in two processes fixes that
// without touching a line of the app:
//
//   step 1 (here)              render → ~407 MB, then the process exits
//   step 2 (minify-dist.mjs)   minify the emitted files → ~90 MB, fresh process
//
// The bytes that end up in dist/ are the same as before — the same code, run
// through the same esbuild minifier Vite would have used, only run after the
// build instead of during it. No design or behaviour changes.
import { build } from 'vite'

await build({
  configFile: 'vite.config.js',
  build: {
    // Minification happens in the second process (scripts/minify-dist.mjs).
    minify: false,
    cssMinify: false,
  },
})
