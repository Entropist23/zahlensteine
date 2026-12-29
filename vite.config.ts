import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [
    VitePWA({
      // Aktualisiert nie mitten in einer Partie, sondern erst nach Zustimmung auf dem Startbildschirm.
      registerType: 'prompt',
      manifest: {
        name: 'Zahlensteine',
        short_name: 'Zahlensteine',
        description: 'Zahlensteine legen, zu zweit bis zu viert.',
        lang: 'de',
        display: 'standalone',
        orientation: 'landscape',
        start_url: './',
        scope: './',
        background_color: '#17434a',
        theme_color: '#0f3036',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
