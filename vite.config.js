import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // Build GitHub Pages : https://spiritdesignbf.github.io/KANOU/
  // En local (dev), la racine reste `/`.
  base: process.env.VITE_BASE || (command === 'build' ? '/KANOU/' : '/'),
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
}))
