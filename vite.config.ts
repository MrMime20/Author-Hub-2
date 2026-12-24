import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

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
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.cpSync(src, dest, { recursive: true, force: true });
  }
}

export default defineConfig(() => {
  const base = process.env.GITHUB_ACTIONS ? '/Author-Hub-2/' : '/';

  return {
    base,
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'fix-src-assets-base-path',
        apply: 'build',
        transform(code: string, id: string) {
          if (base === '/' || !id.includes('/src/')) return null;
          // Rewrites "/src/assets/..." to "/Author-Hub-2/src/assets/..." in JS/TS/CSS
          const updated = code.replace(/(["'`])\/src\/assets\//g, `$1${base}src/assets/`);
          if (updated !== code) {
            return { code: updated, map: null };
          }
          return null;
        },
      },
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
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
          if (fs.existsSync(distDir)) {
            syncTinyMceAssets(distDir);
          }
        },
      },
    ],
    worker: {
      format: 'es' as const,
    },
    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'lucide-react',
        'tinymce',
        'apple-liquid-glass-webgl',
      ],
      exclude: ['@mintplex-labs/piper-tts-web', 'onnxruntime-web'],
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
