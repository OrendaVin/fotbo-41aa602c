// Scratch probe config: the real build config plus treeshake:false, used only to
// measure the memory that the tree-shaking pass costs.
import base from '../vite.config.js'

export default {
  ...base,
  build: {
    ...base.build,
    minify: false,
    cssMinify: false,
    rollupOptions: {
      ...base.build.rollupOptions,
      treeshake: false,
    },
  },
}
