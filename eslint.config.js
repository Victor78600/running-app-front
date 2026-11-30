// Configuration d'ESLint : règles de qualité de code pour les fichiers TypeScript / React
import js from '@eslint/js'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import tseslint from '@typescript-eslint/eslint-plugin'
import tsParser from '@typescript-eslint/parser'
import { defineConfig, globalIgnores } from 'eslint/config'

export default defineConfig([
  globalIgnores(['dist']), // le dossier de build n'est pas analysé
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      '@typescript-eslint': tseslint,
      'react-hooks': reactHooks,
    },
    extends: [
      js.configs.recommended, // règles JavaScript de base
      reactHooks.configs.flat.recommended, // bon usage des hooks (useState, useEffect…)
      reactRefresh.configs.vite, // compatibilité avec le rechargement à chaud de Vite
    ],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser, // window, document, localStorage… sont connus
      parser: tsParser, // permet à ESLint de lire le TypeScript
      parserOptions: {
        ecmaVersion: 'latest',
        ecmaFeatures: { jsx: true },
        sourceType: 'module',
      },
    },
    rules: {
      ...tseslint.configs.recommended.rules,
      'no-unused-vars': 'off', // remplacée par la version TypeScript ci-dessous
      'no-undef': 'off', // TypeScript vérifie déjà les noms inconnus (recommandation typescript-eslint)
      '@typescript-eslint/no-unused-vars': ['error', { varsIgnorePattern: '^[A-Z_]' }],
      // Le hook useAuth est exporté avec son contexte (AuthContext.tsx) : sans effet sur le rechargement à chaud
      'react-refresh/only-export-components': ['error', { allowConstantExport: true, allowExportNames: ['useAuth'] }],
    },
  },
])
