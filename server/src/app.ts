import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { clientOrigins, env, isProd } from './config/env';
import { errorHandler, notFound } from './middleware/error';
import { globalLimiter } from './middleware/rateLimit';
import { sanitize } from './middleware/sanitize';
import routes from './routes';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY);

  app.use(helmet());
  app.use(
    cors({
      origin: clientOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      exposedHeaders: ['Content-Disposition'],
    }),
  );
  app.use(compression());
  if (env.NODE_ENV !== 'test') app.use(morgan(isProd ? 'combined' : 'dev'));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitize);
  app.use('/api', globalLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', uptime: process.uptime() });
  });
  app.use('/api', routes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
