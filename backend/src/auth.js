import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { query } from './db.js';

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const OTP_SECRET = process.env.OTP_SECRET || 'dev-otp-secret';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// "a@b.com" -> email, "+91 98765 43210" -> phone "+919876543210"
export function normalizeIdentifier(raw) {
  const v = String(raw || '').trim();
  if (v.includes('@')) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) throw new HttpError(400, 'Invalid email');
    return { type: 'email', value: v.toLowerCase() };
  }
  const digits = v.replace(/[^\d+]/g, '');
  if (!/^\+\d{8,15}$/.test(digits)) throw new HttpError(400, 'Phone must be in international format, e.g. +919876543210');
  return { type: 'phone', value: digits };
}

export const hashOtp = (identifier, code) =>
  crypto.createHmac('sha256', OTP_SECRET).update(`${identifier}:${code}`).digest('hex');

export const generateOtp = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');

// Plug in Twilio / MSG91 / SES / SendGrid here.
export async function sendOtp({ type, value }, code) {
  console.log(`[otp] would send ${type} code ${code} to ${value}`);
}

export async function createSession(userId) {
  const { rows } = await query('INSERT INTO sessions (user_id) VALUES ($1) RETURNING id', [userId]);
  return jwt.sign({ sub: String(userId), sid: rows[0].id }, JWT_SECRET, { expiresIn: '30d' });
}

export async function verifyToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
  const { rows } = await query(
    'SELECT 1 FROM sessions WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL',
    [payload.sid, payload.sub]
  );
  return rows.length ? { userId: Number(payload.sub), sessionId: payload.sid } : null;
}

function bearer(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7) : null;
}

export async function requireAuth(req, _res, next) {
  const token = bearer(req);
  const auth = token && (await verifyToken(token));
  if (!auth) throw new HttpError(401, 'Unauthorized');
  req.userId = auth.userId;
  req.sessionId = auth.sessionId;
  next();
}

// Sets req.userId if a valid token is present, otherwise continues anonymously.
export async function optionalAuth(req, _res, next) {
  const token = bearer(req);
  const auth = token && (await verifyToken(token));
  req.userId = auth ? auth.userId : 0;
  next();
}
