import cors from 'cors';
import express from 'express';
import { env, isSupabaseConfigured } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import adminRoutes from './routes/admin.js';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import notificationsRoutes from './routes/notifications.js';
import offersRoutes from './routes/offers.js';
import pricesRoutes from './routes/prices.js';
import reportsRoutes from './routes/reports.js';

const app = express();

app.use(
  cors({
    origin: env.clientOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

// Local demo receipt previews (only used before Supabase Storage is connected)
app.use('/uploads', express.static(env.uploadsDir, { fallthrough: false }));

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'KrishiMulya API',
    mode: isSupabaseConfigured ? 'supabase' : 'demo',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', authRoutes);
app.use('/api', catalogRoutes);
app.use('/api', pricesRoutes);
app.use('/api', reportsRoutes);
app.use('/api', offersRoutes);
app.use('/api', adminRoutes);
app.use('/api', notificationsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(env.port, () => {
  console.log(
    `[KrishiMulya] API listening on http://localhost:${env.port} (${
      isSupabaseConfigured ? 'Supabase LIVE mode' : 'Local Demo Fallback mode'
    })`
  );
});
