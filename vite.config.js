import { defineConfig } from 'vite'

export default defineConfig({
  build: {
    rollupOptions: {
      input: { traverse: 'index.html', flight: 'film/flight.html' },
      output: {
        manualChunks(id) {
          if (id.endsWith('/three.core.js')) return 'three-core'
          if (id.includes('/three/build/')) return 'three-webgl'
        }
      }
    }
  }
})
