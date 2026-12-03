import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleAnalyzeRequest } from './server/analyzeHandler.js';
import { handleRouteRequest } from './server/routeHandler.js';

function nagarLensAnalyzePlugin(serverApiKey) {
  const registerMiddleware = (middlewares) => {
    middlewares.use('/api/analyze', async (req, res, next) => {
      if (req.method !== 'POST') {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        next();
        return;
      }

      try {
        const chunks = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const result = await handleAnalyzeRequest(payload, {
          apiKey: serverApiKey || process.env.GEMINI_API_KEY || '',
        });

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result));
      } catch (err) {
        res.statusCode = 400;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err.message || 'Invalid analyze request' }));
      }
    });

    middlewares.use('/api/route', async (req, res, next) => {
      if (req.method !== 'POST') {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }
        next();
        return;
      }

      try {
        const chunks = [];
        for await (const chunk of req) {
          chunks.push(chunk);
        }
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const payload = rawBody ? JSON.parse(rawBody) : {};
        const result = await handleRouteRequest(payload);

        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(result));
      } catch (err) {
        res.statusCode = 502;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: err.message || 'Road routing unavailable' }));
      }
    });
  };

  return {
    name: 'nagarlens-api-analyze',
    configureServer(server) {
      registerMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      registerMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load only non-VITE server-side GEMINI_API_KEY from .env (never bundled into React client)
  const serverEnv = loadEnv(mode, process.cwd(), 'GEMINI_');

  return {
    plugins: [react(), tailwindcss(), nagarLensAnalyzePlugin(serverEnv.GEMINI_API_KEY)],
  };
});
