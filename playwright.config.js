import { defineConfig } from '@playwright/test'
const cloud = process.env.TEST_CLOUD === '1'
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  workers: 1,
  use: { baseURL: 'http://127.0.0.1:5198' },
  webServer: [
    ...(cloud ? [] : [{ command: 'npm run signal', port: 9000 }]),
    {
      command: 'npm run dev -- --host 127.0.0.1 --port 5198 --strictPort',
      port: 5198,
      env: { VITE_PEER_HOST: cloud ? '' : '127.0.0.1' },
    },
  ],
})
