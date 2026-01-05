import express, { Application } from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { idempotencyMiddleware, initIdempotency } from './middleware/idempotency.middleware';
import { gracePeriodJob } from './jobs/grace-period.job';
import { disconnectPrisma } from './db/client';

import operatorRoutes from './routes/operator.routes';
import inboxRoutes from './routes/inbox.routes';
import conversationRoutes from './routes/conversation.routes';
import labelRoutes from './routes/label.routes';
import integrationsRoutes from './routes/integrations.routes';

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

app.use(idempotencyMiddleware);

app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

app.get('/', (req, res) => {
  res.json({
    service: 'Inbox & Allocation Service',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      api: '/api',
    },
  });
});

app.use('/api/operator', operatorRoutes);
app.use('/api/inboxes', inboxRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/labels', labelRoutes);
app.use('/api/integrations', integrationsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function startServer() {
  try {
    await initIdempotency();

    gracePeriodJob.start();

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

function shutdown() {
  console.log('Shutting down gracefully...');
  gracePeriodJob.stop();
  disconnectPrisma();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export { app, startServer };

if (require.main === module) {
  startServer();
}
