import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from 'typescript-eslint'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    // Domain purity (ARCHITECTURE.md §3): pure TS over plain data only.
    files: ['src/domain/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'react',
              message: 'src/domain must not import React.',
            },
            {
              name: 'react-dom',
              message: 'src/domain must not import React DOM.',
            },
            {
              name: 'dexie',
              message: 'src/domain must not import Dexie.',
            },
            {
              name: 'dexie-react-hooks',
              message: 'src/domain must not import Dexie React hooks.',
            },
          ],
          patterns: [
            {
              group: [
                '../ui',
                '../ui/**',
                '../storage',
                '../storage/**',
                '../workers',
                '../workers/**',
                '@/ui',
                '@/ui/**',
                '@/storage',
                '@/storage/**',
                '@/workers',
                '@/workers/**',
              ],
              message: 'src/domain must not import UI, storage, or workers.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'src/domain must not use window.' },
        { name: 'document', message: 'src/domain must not use document.' },
      ],
    },
  },
])
