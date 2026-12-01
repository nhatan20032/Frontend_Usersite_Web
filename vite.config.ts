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
      tailwindcss(),
      react(),
      babel({ presets: [reactCompilerPreset()] })
    ],
  }
})
