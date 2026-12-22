// ESLint (flat config): Main-Prozess, Preload, src und Skripte sind CommonJS,
// .mjs und die Oberfläche sind ES-Module. Formatierung prüft Prettier.
import js from '@eslint/js'
import react from 'eslint-plugin-react'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  { ignores: ['dist/**', 'release/**', 'build/**', 'test-results/**', 'playwright-report/**'] },
  js.configs.recommended,
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    files: ['**/*.mjs'],
    languageOptions: { sourceType: 'module', globals: globals.node },
  },
  {
    rules: {
      // Leere catch-Blöcke sind hier Absicht (Speicher oder Fokus nicht verfügbar).
      'no-empty': ['error', { allowEmptyCatch: true }],
      // Steuerzeichen werden absichtlich aus Namen und Texten gefiltert.
      'no-control-regex': 'off',
      // React wird in den JSX-Dateien importiert, die neue JSX-Umwandlung braucht es nicht.
      'no-unused-vars': ['warn', { varsIgnorePattern: '^React$', ignoreRestSiblings: true }],
    },
  },
  {
    // Laufen auch im Renderer.
    files: ['src/**/*.mjs'],
    languageOptions: { globals: globals.browser },
  },
  {
    // Die Playwright-Specs enthalten Funktionen, die im Fenster ausgeführt werden.
    files: ['e2e/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['renderer/**/*.{js,jsx}', 'vite.config.js'],
    languageOptions: { sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
  },
  {
    files: ['renderer/**/*.{js,jsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { react, 'react-hooks': reactHooks },
    settings: { react: { version: '19' } },
    rules: {
      ...react.configs.flat.recommended.rules,
      ...react.configs.flat['jsx-runtime'].rules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // Das Projekt nutzt keine PropTypes.
      'react/prop-types': 'off',
    },
  },
  {
    // Die Oberfläche spricht den Main-Prozess nur über renderer/api/ an.
    files: ['renderer/**/*.{js,jsx}'],
    ignores: ['renderer/api/**', 'renderer/__tests__/**'],
    rules: {
      'no-restricted-properties': ['error', { object: 'window', property: 'api', message: 'Zugriff über renderer/api/.' }],
    },
  },
]
