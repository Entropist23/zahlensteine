import { defineConfig } from '@playwright/test';

const APP_PORT = 4179;
const BROKER_PORT = 9179;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 3,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    viewport: { width: 844, height: 390 },
    launchOptions: process.env.CI ? {} : { executablePath: process.env.CHROMIUM_PATH ?? '/usr/bin/chromium' },
  },
  // Eigener Vermittlungsdienst: Tests berühren nie den öffentlichen.
  webServer: [
    { command: `npx peerjs --port ${BROKER_PORT}`, port: BROKER_PORT },
    {
      command: `npx vite build --outDir dist-e2e && npx vite preview --outDir dist-e2e --port ${APP_PORT} --strictPort`,
      port: APP_PORT,
      env: { VITE_PEER_HOST: 'localhost', VITE_PEER_PORT: String(BROKER_PORT) },
    },
  ],
});
