import cors from 'cors';
import express from 'express';
import { checkDatabaseConnection } from './config/db.js';
import { env, isCloudinaryConfigured, isDatabaseConfigured } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import demandsRoutes from './routes/demands.js';
import notificationsRoutes from './routes/notifications.js';
import offersRoutes from './routes/offers.js';
import pricesRoutes from './routes/prices.js';
import reportsRoutes from './routes/reports.js';
import tradersRoutes from './routes/traders.js';
import verifierRoutes from './routes/verifier.js';
import { warmCache } from './services/repository.js';

const app = express();

app.use(
  cors({
    origin: env.clientOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

app.use(
  '/uploads',
  express.static(env.uploadsDir, {
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

app.get('/api/health', async (_req, res) => {
  let dbConnected = false;
  if (isDatabaseConfigured) {
    try {
      dbConnected = await checkDatabaseConnection();
    } catch {
      dbConnected = false;
    }
  }
  res.json({
    ok: true,
    service: 'KrishiMulya API',
    mode: isDatabaseConfigured ? 'postgres' : 'demo',
    dbConnected,
    storage: isCloudinaryConfigured ? 'cloudinary' : 'local',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', pricesRoutes);
app.use('/api', reportsRoutes);
app.use('/api', verifierRoutes);
app.use('/api', offersRoutes);
app.use('/api', demandsRoutes);
app.use('/api', tradersRoutes);
app.use('/api', adminRoutes);
app.use('/api', notificationsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, async () => {
  const storageLabel = isCloudinaryConfigured ? 'Cloudinary storage' : 'local uploads';
  if (isDatabaseConfigured) {
    try {
      await checkDatabaseConnection();
      console.log(
        `[KrishiMulya] API listening on http://localhost:${env.port} (PostgreSQL LIVE mode, ${storageLabel})`
      );
      warmCache()
        .then(() => console.log('[KrishiMulya] Market cache warmed.'))
        .catch((err) => console.warn('[KrishiMulya] Cache warmup skipped:', err.message));
    } catch (err) {
      console.error(
        `[KrishiMulya] API listening on http://localhost:${env.port} — DB connection failed:`,
        err.message
      );
    }
  } else {
    console.log(
      `[KrishiMulya] API listening on http://localhost:${env.port} (Local Demo Fallback mode, ${storageLabel})`
    );
  }
});
