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
          .filter((f) => /jetbrains-mono-latin-wght-normal-[\w-]+\.woff2$/.test(f))
          .map((f) => `<link rel="preload" href="${base}${f}" as="font" type="font/woff2" crossorigin>`)
          .join('\n    ');
        // A deep link to a lazy route fetches its chunks alongside the main bundle, not after it.
        const chunkFor = (name: string) =>
          Object.keys(bundle).find((f) => new RegExp(`^assets/${name}-[\\w-]+\\.js$`).test(f));
        const routes: Record<string, (string | undefined)[]> = {
          '#/compare': [chunkFor('DiffView')],
          '#/import': [chunkFor('ImportPanel'), chunkFor('schema')],
        };
        const map = Object.fromEntries(
          Object.entries(routes).map(([k, v]) => [k, v.filter(Boolean).map((f) => base + f)]),
        );
        // Wide screens open the timeline with the flow graph beside it, so fetch that chunk early too.
        const graph = chunkFor('FlowGraph');
        if (graph) map['#wide'] = [base + graph];
        const preload = `<script>(function(m,h){var k0=h.indexOf('#/compare')===0||h.indexOf('#/import')===0?null:'#wide';if(k0&&innerWidth<1024)k0=null;for(var k in m)if((k0&&k===k0)||(k!=='#wide'&&h.indexOf(k)===0))m[k].forEach(function(u){var l=document.createElement('link');l.rel='modulepreload';l.href=u;document.head.appendChild(l)})})(${JSON.stringify(map)},location.hash)</script>`;
        return out.replace('<meta charset="UTF-8" />', (m) => `${m}\n    ${fonts}\n    ${preload}`);
      },
    },
  };
}

export default defineConfig({
  base,
  plugins: [react(), tailwindcss(), firstPaint()],
});
