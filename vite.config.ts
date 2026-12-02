import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8')) as { version: string }

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const rawVersion = (process.env.VITE_APP_VERSION ?? pkg.version).trim()
  if (mode === 'production' && (!/^\d+\.\d+\.\d+$/.test(rawVersion) || rawVersion === '0.0.0')) {
    throw new Error(
      `VITE_APP_VERSION must be set to a valid SemVer (not 0.0.0) for production builds. Received: "${rawVersion}"`
    )
  }

  return {
    define: {
      __APP_VERSION__: JSON.stringify(rawVersion),
    },
    plugins: [
      {
        name: 'firebase-messaging-sw-dev',
        configureServer(server) {
          server.middlewares.use((req, _res, next) => {
            if (req.url === '/firebase-messaging-sw.js') req.url = '/src/firebase-messaging-sw.ts'
            next()
          })
        },
      },
      tailwindcss(),
      react(),
      babel({ presets: [reactCompilerPreset()] })
    ],
    build: {
      rollupOptions: {
        input: {
          main: 'index.html',
          'firebase-messaging-sw': 'src/firebase-messaging-sw.ts',
        },
        output: {
          entryFileNames: (chunk) =>
            chunk.name === 'firebase-messaging-sw'
              ? 'firebase-messaging-sw.js'
              : 'assets/[name]-[hash].js',
        },
      },
    },
  }
})
