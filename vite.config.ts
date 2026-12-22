/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Relative Pfade: Die App läuft unter jeder Adresse, ohne dass hier etwas geändert werden muss.
export default defineConfig({
  base: './',
  // GitHub Pages veröffentlicht den Ordner docs
  build: { outDir: 'docs' },
  define: { __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '0') },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: { globPatterns: ['**/*.{js,css,html,png,woff2}'], navigateFallback: 'index.html' },
      manifest: {
        name: 'TRM – Umsatz und Provision',
        short_name: 'TRM',
        description: 'Umsatz, Provision und Bestand – offline auf deinem Gerät.',
        lang: 'de',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0f2342',
        theme_color: '#0f2342',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
});
