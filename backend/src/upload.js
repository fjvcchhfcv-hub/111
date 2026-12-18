import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import multer from 'multer';
import { HttpError } from './auth.js';

export const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || './uploads');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:4000').replace(/\/$/, '');
export const mediaUrl = (filename) => `${PUBLIC_URL}/media/${filename}`;

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (_req, file, cb) =>
      cb(null, crypto.randomUUID() + path.extname(file.originalname || '').toLowerCase().slice(0, 8)),
  }),
  limits: { fileSize: 500 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (/^(image|video)\//.test(file.mimetype)) cb(null, true);
    else cb(new HttpError(400, 'Only image and video uploads are allowed'));
  },
});

export const isVideo = (file) => file.mimetype.startsWith('video/');

// Best-effort thumbnail via ffmpeg. Returns a public URL or null if ffmpeg is unavailable.
export function makeThumbnail(file) {
  const out = file.filename.replace(/\.[^.]+$/, '') + '.jpg';
  return new Promise((resolve) => {
    execFile(
      'ffmpeg',
      ['-y', '-i', file.path, '-ss', '00:00:01', '-frames:v', '1', '-vf', 'scale=640:-2', path.join(UPLOAD_DIR, out)],
      (err) => resolve(err ? null : mediaUrl(out))
    );
  });
}
