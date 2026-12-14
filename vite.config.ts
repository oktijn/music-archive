import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: 'localhost',
    watch: { ignored: ['**/.cache/**', '**/.local/**', '**/previews/**', '**/exports/**'] },
    fs: { allow: ['assets/mininterface', 'assets/ui'], deny: ['.env', '.env.*', '**/.git/**', '**/.local/**', '**/.cache/**', '**/previews/**',
      '**/exports/**', '**/backups/**', '**/credentials/**', '*.{crt,pem,key}'] }
  },
  plugins: [sveltekit({ adapter: adapter() })]
});
