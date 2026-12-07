// ESLint = our "checkstyle". It reads the code (without running it) and flags bugs,
// risky patterns and style problems. Run it with `npm run lint`.
// Formatting (spaces, quotes, line length) is handled separately by Prettier.
import pluginVue from 'eslint-plugin-vue'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import globals from 'globals'

export default defineConfigWithVueTs(
  { ignores: ['dist/**', 'coverage/**', 'drizzle/**', 'data/**', 'node_modules/**'] },

  pluginVue.configs['flat/recommended'],
  // "TypeCheckedRecommended" also uses type information, so it catches things like
  // forgotten `await`s and unsafe use of `any`
  vueTsConfigs.recommendedTypeChecked,
  skipFormatting, // turns off style rules that clash with Prettier

  {
    languageOptions: {
      parserOptions: { projectService: { allowDefaultProject: ['eslint.config.js'] } },
    },
    rules: {
      // --- Best practice rules we want to enforce ---
      eqeqeq: ['error', 'always'], // === not ==
      'no-var': 'error',
      'prefer-const': 'error',
      'no-console': ['warn', { allow: ['warn', 'error'] }], // use console.warn/error, not log
      'no-throw-literal': 'error',
      'no-else-return': 'warn',
      complexity: ['warn', 12], // functions with too many branches are hard to test
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error', // `import type { X }` for types
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', ignoreRestSiblings: true },
      ],
      '@typescript-eslint/no-floating-promises': 'error', // every promise is awaited or handled
      // Express 5 handles errors from async route handlers, so passing them is fine
      '@typescript-eslint/no-misused-promises': [
        'error',
        { checksVoidReturn: { arguments: false } },
      ],
      'vue/multi-word-component-names': 'error',
      'vue/block-lang': ['error', { script: { lang: 'ts' } }], // <script lang="ts">
      'vue/define-macros-order': 'warn',
    },
  },

  // Backend: runs in Node, so console.log for startup messages is fine
  {
    files: ['server/**/*.ts', 'vite.config.ts', 'vitest.config.ts', 'drizzle.config.ts'],
    languageOptions: { globals: globals.node },
    rules: { 'no-console': 'off' },
  },

  // Frontend: runs in the browser
  {
    files: ['src/**/*.{ts,vue}'],
    languageOptions: { globals: globals.browser },
  },

  // Tests: a bit more relaxed. Fake data and JSON responses are often loosely typed.
  {
    files: ['**/*.test.ts', 'server/test/**/*.ts'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/unbound-method': 'off', // vi.mocked(api).fn is fine
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
)
