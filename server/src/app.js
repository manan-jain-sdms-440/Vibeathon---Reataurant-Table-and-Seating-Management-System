import express from 'express';
import cors from 'cors';
import { config } from './config/env.js';
import authRoutes from './routes/auth.routes.js';
import tablesRoutes from './routes/tables.routes.js';
import reservationsRoutes from './routes/reservations.routes.js';
import publicRoutes from './routes/public.routes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

app.use(cors({ origin: config.clientOrigin }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.use('/api/auth', authRoutes);
app.use('/api/tables', tablesRoutes);
app.use('/api/public', publicRoutes);
app.use('/api', reservationsRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
