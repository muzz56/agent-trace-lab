import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const base = '/agent-trace-lab/';

/**
 * Production only: inline the (small) stylesheet into index.html so it does not block the first
 * paint with a second round trip, and preload the two Latin font files used above the fold.
 */
function firstPaint(): Plugin {
  return {
    name: 'first-paint',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const bundle = ctx.bundle ?? {};
        let out = html;
        for (const [file, chunk] of Object.entries(bundle)) {
          if (chunk.type !== 'asset' || !file.endsWith('.css')) continue;
          const tag = new RegExp(`<link rel="stylesheet"[^>]*href="${base}${file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`);
          if (tag.test(out)) {
            out = out.replace(tag, () => `<style>${String(chunk.source)}</style>`);
            delete bundle[file];
          }
        }
        const fonts = Object.keys(bundle)
          .filter((f) => /geist-(mono-)?latin-wght-normal-[\w-]+\.woff2$/.test(f))
          .map((f) => `<link rel="preload" href="${base}${f}" as="font" type="font/woff2" crossorigin>`)
          .join('\n    ');
        return out.replace('<meta charset="UTF-8" />', (m) => `${m}\n    ${fonts}`);
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), firstPaint()],
});
