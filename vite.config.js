import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

function localApiDevPlugin() {
  return {
    name: 'local-api-dev-middleware',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');

      server.middlewares.use(async (req, res, next) => {
        const cleanUrl = (req.url || '').split('?')[0];
        if (cleanUrl !== '/api/assistant' && cleanUrl !== '/api/chat') {
          return next();
        }

        res.setHeader('Content-Type', 'application/json');

        if (req.method === 'OPTIONS') {
          res.statusCode = 200;
          return res.end();
        }

        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end(JSON.stringify({ error: 'Method not allowed. Use POST.' }));
        }

        try {
          const chunks = [];
          for await (const chunk of req) {
            chunks.push(chunk);
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const parsedBody = rawBody ? JSON.parse(rawBody) : {};

          const { handleAssistantRequest } = await import('./api/_assistantHandler.js');
          const result = await handleAssistantRequest(
            parsedBody,
            env.GEMINI_API_KEY || process.env.GEMINI_API_KEY
          );

          res.statusCode = result.statusCode;
          return res.end(JSON.stringify(result.payload));
        } catch (err) {
          res.statusCode = err?.status || 500;
          return res.end(
            JSON.stringify({
              error: err?.message || 'Local API handler failed.',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localApiDevPlugin()],
  server: {
    port: 3000,
    open: true,
  },
});
