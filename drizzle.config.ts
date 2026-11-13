import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/db/schema',
  out: './drizzle',
  dbCredentials: { url: 'data/app.db' },
})
