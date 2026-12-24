import express from 'express';
import cors from 'cors';
import usersRouter from './routes/users.js';
import tradesRouter from './routes/trades.js';
import commentsRouter from './routes/comments.js';
import marketRouter from './routes/market.js';
import attachmentsRouter from './routes/attachments.js';
import path from 'path';
import { errorHandler } from './utils/errorHandler.js';
import { auth } from './middleware/auth.js';

const app = express();

// Browsers must not guess a different content type
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  next();
});

// CORS: allow all in dev if ALLOW_ALL_ORIGINS=true, else use CLIENT_ORIGIN list or allow all if empty
const origins = (process.env.CLIENT_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
const allowAll = String(process.env.ALLOW_ALL_ORIGINS || '').toLowerCase() === 'true';
const originConfig = allowAll ? true : (origins.length ? origins : true);
app.use(cors({
  origin: originConfig,
  allowedHeaders: ['Content-Type', 'X-Authorization'],
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  optionsSuccessStatus: 204,
}));

app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true }));

app.use(auth);

app.use('/users', usersRouter);
app.use('/data/trades', tradesRouter);

app.use('/data/comments', commentsRouter);
app.use('/market', marketRouter);
// serve uploads as static files
// the CSP stops scripts in any HTML file uploaded before the type check existed
app.use('/uploads', express.static(path.resolve('uploads'), {
  setHeaders: (res) => res.set('Content-Security-Policy', "default-src 'none'; sandbox"),
}));
// attachments endpoints under /data
app.use('/data', attachmentsRouter);

app.use(errorHandler);

export default app;




