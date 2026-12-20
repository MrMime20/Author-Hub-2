import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/Author-Hub-2/',
  plugins: [react()],
});

function syncTinyMceAssets(targetBaseDir: string): void {
  const nm = path.resolve(__dirname, 'node_modules/tinymce');
  if (!fs.existsSync(nm)) return;

  const copies: Array<[string, string]> = [
    ['skins/ui/oxide', 'tinymce/skins/ui/oxide'],
    ['skins/ui/oxide-dark', 'tinymce/skins/ui/oxide-dark'],
    ['skins/content/default', 'tinymce/skins/content/default'],
    ['skins/content/dark', 'tinymce/skins/content/dark'],
    ['plugins/emoticons/js/emojis.min.js', 'tinymce/emoticons/emojis.min.js'],
    ['plugins/help/js/i18n/keynav/en.js', 'tinymce/plugins/help/js/i18n/keynav/en.js'],
  ];

  for (const [srcRel, destRel] of copies) {
    const src = path.join(nm, srcRel);
    const dest = path.join(targetBaseDir, destRel);
    if (!fs.existsSync(src)) continue;
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.cpSync(src, dest, {recursive: true, force: true});
  }
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          if (fs.existsSync(distDir)) {
            syncTinyMceAssets(distDir);
          }
        },
      },
    ],
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'tinymce',
        'apple-liquid-glass-webgl',
      ],
    },
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      hmr: process.env.DISABLE_HMR !== 'true',
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
