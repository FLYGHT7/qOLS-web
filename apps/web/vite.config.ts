import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
import fs from 'node:fs'
import path from 'node:path'

// Cesium is installed at the monorepo root, not inside frontend/node_modules.
// vite-plugin-cesium can't find it there, so we replace it with this inline plugin.
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const cesiumBuildDir = resolve(path.dirname(require.resolve('cesium/package.json')), 'Build/Cesium')

const MIME: Record<string, string> = {
  '.js':    'application/javascript',
  '.css':   'text/css',
  '.json':  'application/json',
  '.wasm':  'application/wasm',
  '.png':   'image/png',
  '.jpg':   'image/jpeg',
  '.svg':   'image/svg+xml',
  '.gif':   'image/gif',
  '.woff2': 'font/woff2',
  '.woff':  'font/woff',
  '.ttf':   'font/ttf',
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'cesium-dev-assets',
      // Dev server: serve /cesium/* directly from the cesium Build directory
      configureServer(server) {
        server.middlewares.use('/cesium', (req, res, next) => {
          const filePath = path.join(cesiumBuildDir, req.url ?? '/')
          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            const ext = path.extname(filePath)
            res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream')
            fs.createReadStream(filePath).pipe(res)
          } else {
            next()
          }
        })
      },
      // Production build: copy Cesium assets into dist/cesium/
      async closeBundle() {
        const outDir = resolve(import.meta.dirname, 'dist/cesium')
        await fs.promises.cp(cesiumBuildDir, outDir, { recursive: true })
      },
    },
  ],
  define: {
    // Tell Cesium where to find its workers and assets at runtime
    CESIUM_BASE_URL: JSON.stringify('/cesium'),
  },
  resolve: {
    alias: { '@': resolve(import.meta.dirname, 'src') },
  },
  build: {
    rolldownOptions: {
      output: {
        // Keep Cesium in its own long-cached chunk; it changes far less often than app code.
        codeSplitting: { groups: [{ name: 'cesium', test: /node_modules[\\/]cesium/ }] },
      },
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
})
