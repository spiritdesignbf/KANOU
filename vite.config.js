import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    // Build GitHub Pages : https://spiritdesignbf.github.io/KANOU/
    // En local (dev), la racine reste `/`.
    base: env.VITE_BASE || (command === 'build' ? '/KANOU/' : '/'),
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
    },
    plugins: [react()],
  }
})

