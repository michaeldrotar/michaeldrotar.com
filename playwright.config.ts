import { defineConfig } from '@playwright/test'

const url = 'http://localhost:4399'

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  use: { baseURL: url },
  webServer: {
    // Runs next to any other preview.
    command: 'astro preview --port 4399 --ignore-lock',
    url,
  },
})
