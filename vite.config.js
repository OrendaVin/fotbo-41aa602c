import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// allowedHosts is REQUIRED: the preview runs on a <id>.preview.ai.fbo.site
// subdomain and Vite answers 403 "Blocked request" to unknown Host headers.
// '.fbo.site' covers both the preview and the published <name>.fbo.site domain.
export default defineConfig({
  plugins: [
    react(),
    // Tailwind v4. `optimize: false` switches off the plugin's own pass through
    // lightningcss (the Rust CSS minifier it spawns inside this process). That
    // pass needs ~100 MB on top of the Rollup render and is what pushed the
    // build past the 512 MB container cap — the process was SIGKILLed at
    // "rendering chunks" with no error message. Without it the same stylesheet
    // is emitted, minified by Vite's own `cssMinify: 'esbuild'` below (198 kB
    // → 27 kB gzipped), so the design is byte-for-byte the same.
    tailwindcss({ optimize: false }),
  ],
  preview: { allowedHosts: ['.fbo.site'] },
  server: {
    allowedHosts: ['.fbo.site'],
    proxy: { '/api': 'http://localhost:3001' },
  },
  build: {
    // The build runs inside a memory-limited container (512 MB). These options
    // keep the peak footprint of the build itself as small as possible without
    // touching a single line of the app — the output is the same bundle.
    //
    // reportCompressedSize gzips every emitted file just to print a size table;
    // that pass is pure overhead here, so it is switched off.
    reportCompressedSize: false,
    // No source maps in production: they are the single largest extra buffer a
    // build holds per module.
    sourcemap: false,
    // esbuild is the fastest and lightest minifier Vite ships (also the default,
    // stated explicitly so a future change cannot silently swap in terser).
    minify: 'esbuild',
    cssMinify: 'esbuild',
    // The app is one large bundle by design (a single-page storefront); the
    // default 500 kB warning would only add noise to the build log.
    chunkSizeWarningLimit: 1500,
    // No downlevelling: esbuild then only parses the JSX and minifies, instead
    // of also rewriting every modern expression for es2020 browsers. That pass
    // is what kept the final render over the container's memory cap (the same
    // reason the heap limit in package.json is 320 MB), and it also shaves a
    // few kB off each chunk. The app already needs a modern engine for its
    // stylesheet (colour-mix, oklch, nesting), so no visitor loses anything.
    target: 'esnext',
    rollupOptions: {
      output: {
        // ── Why the bundle is split into four layers ────────────────────────
        //
        // Rendering ONE 2.2 MB chunk is what killed the build: Rollup holds the
        // code of the whole chunk in memory while it prints it, and inside a
        // 512 MB container that push crossed the cap (the process was killed by
        // the kernel, not by V8). The fix is not more memory — it is printing
        // the same code in four smaller pieces, which Rollup renders one at a
        // time.
        //
        // ── THE ONE RULE: the arrows must only ever point DOWN ──────────────
        //
        //   vendor ← core ← admin ← app            (app = the entry chunk)
        //
        // A chunk that imports the chunk it is imported BY is a cycle, and a
        // cycle between bundles is a warning you cannot ship: the browser has to
        // evaluate one of the two first, and whichever it is sees the other one's
        // exports still empty. Rollup guards its own module bindings against
        // that, but an imported NAMESPACE OBJECT (the `import * as React` that
        // React DOM and React Router use) is plain `undefined` while its chunk is
        // still starting — and the first thing evaluated then throws
        //
        //   Uncaught TypeError: Cannot read properties of undefined
        //                      (reading 'createContext')
        //
        // which is a white screen, because it happens before React can mount the
        // first component. Two ways to build that loop, both closed below:
        //
        //   1. THE ENTRY IS NOT PART OF ANY GROUP. Vite's entry module is the
        //      HTML proxy (`<project>/index.html`), not a file under src/, so a
        //      rule worded «everything that is not /src/ joins the vendor group»
        //      silently drops the ENTRY into the vendor group. Rollup cannot
        //      split a group that contains the entry, so it merged the whole
        //      group into the entry chunk: React, React DOM and React Router
        //      ended up inside the entry bundle and every other chunk imported
        //      React FROM the chunk that imports it (Rollup even printed
        //      «Circular chunk: core -> vendor -> core»). First rule below keeps
        //      the entry, and Vite's own virtual modules, out of the split.
        //   2. A FEATURE FILE NEEDED BY TWO LAYERS. The shop's own renderer for
        //      the hero banner (features/home/HeroPanel.jsx) is used by the home
        //      page AND by its editor in the admin panel; sitting in the app
        //      chunk while admin imported it made app → admin → app. It belongs
        //      to `core` now — see the shared feature list below.
        //
        // So every module that more than one chunk needs at start-up lives in a
        // LOWER layer, and no layer imports a higher one:
        //
        //   vendor  React, React DOM, React Router, every other node_modules —
        //           initialised first, so the namespace objects the libraries
        //           hand around are already real when anything below runs.
        //   core    helpers (lib), mock data (data), the context stores
        //           (store), the API clients (services), hooks, shared UI — plus
        //           the handful of feature files that core itself needs or that
        //           another layer needs: the catalog's section list, the benefits
        //           copy, the checkout options, and the home hero (defaults AND
        //           its renderer, which the admin panel's own hero editor
        //           imports).
        //   admin   the owner's panel — reads core, never the other way round.
        //   app     every other page/feature plus the router; nothing imports it.
        //
        // Nothing about the app changes: same modules, same code, same order —
        // the browser downloads four files instead of one, and the vendor layer
        // stays cached across deploys.
        manualChunks(id) {
          // 0. A CommonJS interop shim belongs to the layer of the module it
          //    stands in front of. Vite wraps every CommonJS dependency in a
          //    thin proxy whose id is NUL-prefixed, e.g.
          //
          //      \0/…/node_modules/react/index.js?commonjs-es-import
          //
          //    — and that shim is the `React` OBJECT itself, the one that
          //    react-router, react-dom and every other library holds while they
          //    call React.createContext. The virtual-module rule below sent it
          //    to no group, Rollup parked it in `core`, and the vendor layer
          //    (react-router) then imported it FROM `core` while `core` imported
          //    `vendor`: the exact `core -> vendor -> core` loop described
          //    above, and the white screen it causes. Classified BEFORE the
          //    virtual-module guard, it lands in `vendor` with the rest of
          //    React, so the arrows only ever point down again.
          const realId = id.startsWith('\0') ? id.slice(1) : id
          if (realId.includes('/node_modules/')) return 'vendor'
          // 1. NEVER the entry, never Vite's virtual modules.
          //    `<project>/index.html` is the build's entry module; Vite's own
          //    helpers (\0vite/...) are tiny leaves the entry chunk already
          //    needs. If any of these joined a group, Rollup would have to merge
          //    that whole group into the entry chunk — React would be back inside
          //    the entry chunk and the loop from the note above would reopen.
          if (id.includes('.html') || id.startsWith('\0')) return undefined
          // 2. Every dependency — React first of all — in the bottom layer, so
          //    it is initialised before anything that imports it.
          if (id.includes('/node_modules/')) return 'vendor'
          // 3. The owner's panel: reads the layers below, never the other way.
          if (id.includes('/src/features/admin/')) return 'admin'
          // 4. Below the features: helpers, data, stores, hooks, shared UI. The
          //    feature files listed here are the ones a lower layer or another
          //    layer needs, so they join this layer too — otherwise core/admin
          //    and app would import each other (see the loops explained above).
          if (
            /\/src\/(lib|data|store|services|hooks|components)\//.test(id) ||
            /\/src\/features\/(catalog\/catalogSections|benefits\/|home\/heroDefaults|home\/HeroPanel|checkout\/checkoutOptions)/.test(
              id
            )
          ) {
            return 'core'
          }
          // 5. Everything else — every other page/feature plus the router — is
          //    the app chunk, and nothing imports it: the arrows only ever point
          //    down (vendor ← core ← admin ← app).
          return undefined
        },
      },
    },
  },
})
