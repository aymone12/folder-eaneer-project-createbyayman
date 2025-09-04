import { createServer as createViteServer } from 'vite';
import express from 'express';
import { fileURLToPath } from 'url';
import path, { dirname } from 'path';
import fs from 'fs';
import type { Express, Request, Response, NextFunction } from 'express';
import type { ViteDevServer } from 'vite';

// Get the current file's directory
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Resolve the client directory path
const clientPath = path.resolve(__dirname, '../../client');

// Simple logging function
export function log(message: string, source = 'express'): void {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] [${source}] ${message}`);
}

// Setup Vite in development mode
export async function setupVite(app: Express, server: any): Promise<void> {
  try {
    // Create Vite server in middleware mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
      root: clientPath,
    });

    // Use vite's connect instance as middleware
    app.use(vite.middlewares);

    // Apply Vite HTML dev server
    app.use('*', async (req: Request, res: Response, next: NextFunction) => {
      const url = req.originalUrl;

      try {
        // 1. Read index.html
        let template = fs.readFileSync(
          path.resolve(clientPath, 'index.html'),
          'utf-8'
        );

        // 2. Apply Vite HTML transforms
        template = await vite.transformIndexHtml(url, template);

        // 3. Load the server entry
        const { render } = await vite.ssrLoadModule('/src/entry-server.tsx');

        // 4. Render the app HTML
        const appHtml = await render(url);

        // 5. Inject the app-rendered HTML into the template
        const html = template.replace(`<!--ssr-outlet-->`, appHtml);

        // 6. Send the rendered HTML back
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e: any) {
        // If an error is caught, let Vite fix the stack trace
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });

    log('Vite development server enabled', 'vite');
  } catch (error) {
    log(`Vite setup error: ${error}`, 'vite');
    throw error;
  }
}

// Serve static files in production
export function serveStatic(app: Express): void {
  try {
    // Serve static files from the client/dist directory
    app.use(express.static(path.join(clientPath, 'dist'), {
      index: false, // Don't serve index.html for directories
      maxAge: '1y', // Cache static assets for 1 year
    }));

    // Handle SPA routing - serve index.html for all other routes
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(clientPath, 'dist/index.html'));
    });

    log('Serving static files from dist directory', 'express');
  } catch (error) {
    log(`Static file serving error: ${error}`, 'express');
    throw error;
  }
}

export default {
  log,
  setupVite,
  serveStatic,
};
