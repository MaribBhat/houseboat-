import 'dotenv/config';
import express from 'express';
import path from 'path';
import { getDb, getUploadsDir } from './src/server/db.ts';
import { releaseExpiredHolds } from './src/server/bookingEngine.ts';
import { publicRouter } from './src/server/routes/public.ts';
import { bookingRouter } from './src/server/routes/booking.ts';
import { adminRouter } from './src/server/routes/admin.ts';

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Initialize persistent SQLite database on startup
  const db = getDb();

  // Scheduled hold expiry release every 60 seconds (in addition to inline transactional expiry checks)
  const cleanupTimer = setInterval(() => {
    try {
      releaseExpiredHolds(db);
    } catch (err) {
      console.error('Scheduled hold cleanup error:', err);
    }
  }, 60 * 1000);
  cleanupTimer.unref();

  // Security headers (iframe-compatible for AI Studio preview)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
    next();
  });

  // Healthcheck endpoint for Render / Railway / Docker
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, status: 'healthy', timestamp: new Date().toISOString() });
  });

  // Preserve raw body for Razorpay HMAC webhook signature verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req: any, _res, buf) => {
        req.rawBody = buf.toString('utf8');
      },
    })
  );
  app.use(express.urlencoded({ extended: true }));

  // Serve uploaded real hotel photographs safely
  const uploadsDir = getUploadsDir();
  app.use('/uploads', express.static(uploadsDir, { maxAge: '7d', dotfiles: 'deny' }));

  // Mount API routers
  app.use(publicRouter);
  app.use(bookingRouter);
  app.use(adminRouter);

  // API error handler (never leaks stack traces or raw SQL errors)
  app.use('/api', (err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('API Error:', err);
    res.status(err?.statusCode || 500).json({ error: err?.message || 'Internal server error.' });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kashmir Hotel platform running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
