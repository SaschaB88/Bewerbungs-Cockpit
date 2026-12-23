import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Komponententests für die React-Oberfläche (jsdom). Die übrigen Tests in
// test/ laufen weiter mit node --test; E2E-Tests liegen in e2e/ (Playwright).
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['renderer/__tests__/**/*.test.jsx'],
    setupFiles: ['renderer/__tests__/setup.js'],
    restoreMocks: true,
    // Nur mit --coverage.enabled (npm run coverage:ui). Zählt die ganze
    // Oberfläche, auch Dateien, die kein Test lädt.
    coverage: {
      provider: 'v8',
      include: ['renderer/**/*.{js,jsx}'],
      exclude: ['renderer/__tests__/**'],
      reporter: ['text-summary', 'json-summary'],
      reportsDirectory: 'coverage/ui',
      thresholds: { statements: 68, branches: 57, functions: 64, lines: 69 },
    },
  },
})
