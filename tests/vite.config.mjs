import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
export default defineConfig({ plugins: [vue()], resolve: { alias: { '@emailjs/browser': fileURLToPath(new URL('./correo-simulado.mjs', import.meta.url)) } }, build: {
  outDir: 'tests/.build', lib: { entry: 'tests/browser-entry.js', name: 'SakilaTest', formats: ['iife'], fileName: () => 'portal.js' },
  // En el navegador real Vite separa estas bibliotecas bajo demanda.
  // Mantenerlas externas también aquí evita ejecutar su inicialización en JSDOM.
  rollupOptions: { external: ['jspdf'] },
  minify: false
}, define: { 'process.env.NODE_ENV': JSON.stringify('production') } });
