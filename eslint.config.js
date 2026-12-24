import js from '@eslint/js'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const MOST_COMPLEXITY = 15

export default defineConfig([
  // Everything git ignores, and the folders that aren't part of the app
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    '.claude/',
    '.venv/',
    'community_contributions/',
    'course/',
    'data/',
    'mockups/',
    'playwright-report/',
    'test-results/',
  ]),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: { complexity: ['error', MOST_COMPLEXITY] },
  },
  {
    files: ['**/*.{js,mjs}', '*.ts', 'e2e/**/*.ts', 'frontend/vite.config.ts'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    languageOptions: { globals: globals.browser },
  },
])
