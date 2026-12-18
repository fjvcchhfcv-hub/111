import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { pool } from './db.js';
import { UPLOAD_DIR } from './upload.js';
import { attachWs } from './ws.js';
import { HttpError } from './auth.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import postRoutes from './routes/posts.js';
import storyRoutes from './routes/stories.js';
import messageRoutes from './routes/messages.js';

const app = express();
app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// express.static handles HTTP Range requests, which video seeking needs
app.use('/media', express.static(UPLOAD_DIR, { maxAge: '7d', immutable: true }));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use(authRoutes, userRoutes, postRoutes, storyRoutes, messageRoutes);

// Serve the exported web app (app/dist) from the same origin, with SPA fallback
const WEB_DIR = process.env.WEB_DIR || fileURLToPath(new URL('../../app/dist', import.meta.url));
if (fs.existsSync(WEB_DIR)) {
  app.use(express.static(WEB_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || !req.accepts('html')) return next();
    res.sendFile(path.join(WEB_DIR, 'index.html'));
  });
}

app.use((_req, _res, next) => next(new HttpError(404, 'Not found')));

// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  if (err.code === '23503') return res.status(404).json({ error: 'Referenced item not found' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Server error' : err.message });
});

// Apply the (idempotent) schema on boot so a fresh hosted database just works
const schema = fs.readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8');
await pool.query(schema);

const server = http.createServer(app);
attachWs(server);

const port = Number(process.env.PORT) || 4000;
server.listen(port, () => console.log(`API on :${port}  (ws at /ws)`));
