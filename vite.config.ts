import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: { watch: { ignored: ['**/.cache/**'] } },
  plugins: [sveltekit({ adapter: adapter() })]
});
