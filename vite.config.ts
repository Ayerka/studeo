import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createCsp } from './worker/headers.js';

const API_ROUTES: Record<string, string> = {
  '/api/study': 'study',
  '/api/task-help': 'task-help',
  '/api/ocr': 'ocr',
};

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const supabaseUrl = env.VITE_SUPABASE_URL;
  const supabaseKey = env.VITE_SUPABASE_PUBLISHABLE_KEY;

  const proxy = supabaseUrl && supabaseKey
    ? Object.fromEntries(
        Object.entries(API_ROUTES).map(([route, functionName]) => [
          route,
          {
            target: supabaseUrl,
            changeOrigin: true,
            rewrite: () => `/functions/v1/student-ai/${functionName}`,
            headers: { apikey: supabaseKey },
          },
        ]),
      )
    : undefined;

  const csp = createCsp(supabaseUrl);

  return {
    plugins: [
      tailwindcss(),
      react(),
      {
        name: 'studeo-csp',
        transformIndexHtml(html) {
          // Vite's dev server injects inline scripts, so the strict production
          // policy is only applied to built HTML. The Worker adds it as a header.
          if (command === 'serve') {
            return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
          }
          return html.replace('__STUDEO_CSP__', csp);
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
    build: {
      outDir: 'dist/client',
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'react-vendor',
                test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/,
              },
              {
                name: 'supabase-vendor',
                test: /node_modules[\\/]@supabase[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: { proxy },
    preview: { proxy },
  };
});
