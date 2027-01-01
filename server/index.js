/**
 * @fileoverview Main Express server entry point for the Likhit platform.
 * Loads environment, configures middleware, mounts routes, and starts listening.
 */

import 'dotenv/config';

import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';

import uploadRoutes from './routes/upload.js';
import extractRoutes from './routes/extract.js';
import documentRoutes from './routes/documents.js';
import formatRoutes from './routes/formats.js';
import errorHandler from './middleware/errorHandler.js';
import { startScheduledCleanup } from './utils/cleanup.js';

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 3001;
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// ─── Ensure uploads directory exists ─────────────────────────────────────────

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  console.log(`[init] Created uploads directory: ${path.resolve(UPLOAD_DIR)}`);
}

// ─── Middleware ──────────────────────────────────────────────────────────────

app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  }),
);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// ─── Health check ────────────────────────────────────────────────────────────

app.get('/api/health', (_req, res) => {
  res.status(200).json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
      environment: process.env.NODE_ENV || 'development',
    },
  });
});

// ─── Routes ──────────────────────────────────────────────────────────────────

app.use('/api/upload', uploadRoutes);
app.use('/api/extract', extractRoutes);
app.use('/api/documents', documentRoutes);
app.use('/api/formats', formatRoutes);

// ─── 404 handler ─────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: 'The requested endpoint does not exist.',
  });
});

// ─── Global error handler (must be registered last) ─────────────────────────

app.use(errorHandler);

// ─── Start server ────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`\n  🏛️  Likhit server running on http://localhost:${PORT}`);
  console.log(`  📁  Uploads directory: ${path.resolve(UPLOAD_DIR)}`);
  console.log(`  🌍  Environment: ${process.env.NODE_ENV || 'development'}\n`);
});

// ─── Scheduled file cleanup (runs every hour, removes files > 1 hour old) ───

startScheduledCleanup(UPLOAD_DIR);

export default app;
