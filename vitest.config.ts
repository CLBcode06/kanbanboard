import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

// Two test projects: the Express/Drizzle backend runs in plain Node,
// the Vue frontend runs in a fake browser (happy-dom).
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'server',
          environment: 'node',
          include: ['server/**/*.test.ts'],
        },
      },
      {
        plugins: [vue()],
        test: {
          name: 'web',
          environment: 'happy-dom',
          include: ['src/**/*.test.ts'],
        },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['server/**/*.ts', 'src/**/*.{ts,vue}'],
      exclude: ['**/*.test.ts', 'server/test/**', 'server/index.ts', 'src/main.ts'],
      reporter: ['text', 'html', 'cobertura'], // terminal table, browsable report, GitLab format
      // `npm run test:coverage` FAILS if any of these drop below 60%
      thresholds: {
        statements: 60,
        branches: 60,
        functions: 60,
        lines: 60,
      },
    },
  },
})
