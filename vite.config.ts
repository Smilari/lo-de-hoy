import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so the same build works as a Claude artifact, on GitHub Pages
  // or inside a native wrapper (Capacitor / Trusted Web Activity).
  base: './',
  build: {
    target: 'es2022',
    sourcemap: true,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
    coverage: {
      include: ['src/domain/**', 'src/state/**', 'src/i18n/**', 'src/storage/**'],
    },
  },
});
