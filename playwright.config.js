import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5198' },
  webServer: [
    { command: 'npm run signal', port: 9000 },
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5198 --strictPort',
      port: 5198,
      env: { VITE_PEER_HOST: '127.0.0.1' },
    },
  ],
})
