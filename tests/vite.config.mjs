import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
export default defineConfig({ plugins: [vue()], build: {
  outDir: 'tests/.build', lib: { entry: 'tests/browser-entry.js', name: 'SakilaTest', formats: ['iife'], fileName: () => 'portal.js' },
  minify: false
}, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
