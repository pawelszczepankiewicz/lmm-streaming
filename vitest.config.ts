import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

// Testy jednostkowe nie potrzebują całego Nuxta: testowany kod importuje Vue wprost.
export default defineConfig({
  resolve: {
    alias: {
      '#shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '~': fileURLToPath(new URL('./app', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
