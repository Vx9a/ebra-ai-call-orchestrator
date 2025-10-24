import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { rawBodyBuffer } from './middleware/rawBody.js';
import callsRouter from './routes/calls.js';
import callbacksRouter from './routes/callbacks.js';
import metricsRouter from './routes/metrics.js';
import { openApiSpec } from './docs.js';

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ verify: rawBodyBuffer }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
app.get('/openapi.json', (_req, res) => res.json(openApiSpec));

app.use('/calls', callsRouter);
app.use('/callbacks', callbacksRouter);
app.use('/metrics', metricsRouter);

export default app;
