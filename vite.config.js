import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig(({ command, isPreview }) => ({
  // GitHub Pages serves production from a repository subdirectory. Keep the
  // development server at / so existing localhost links continue to work.
  base: command === 'build' || isPreview ? '/csc316_nba_visualizations/' : '/',
  plugins: [svelte()],
}));
