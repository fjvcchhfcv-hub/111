import crypto from 'node:crypto';
import { Router } from 'express';
import { query } from '../db.js';
import {
  HttpError, normalizeIdentifier, generateOtp, hashOtp, sendOtp,
  createSession, requireAuth,
} from '../auth.js';

const router = Router();

// Step 1: request a one-time code by email or phone
router.post('/auth/otp/request', async (req, res) => {
  const id = normalizeIdentifier(req.body.identifier);
  const { rows } = await query(
    `SELECT count(*)::int AS n FROM otp_codes WHERE identifier = $1 AND created_at > now() - interval '15 minutes'`,
    [id.value]
  );
  if (rows[0].n >= 5) throw new HttpError(429, 'Too many codes requested. Try again later.');

  const code = generateOtp();
  await query(
    `INSERT INTO otp_codes (identifier, code_hash, expires_at) VALUES ($1, $2, now() + interval '10 minutes')`,
    [id.value, hashOtp(id.value, code)]
  );
  await sendOtp(id, code);
  res.json({ ok: true, ...(process.env.DEV_RETURN_OTP === 'true' ? { dev_code: code } : {}) });
});

// Step 2: verify the code. New users must also send a username (a second call with the same code).
router.post('/auth/otp/verify', async (req, res) => {
  const id = normalizeIdentifier(req.body.identifier);
  const code = String(req.body.code || '').trim();

  const { rows: otps } = await query(
    `SELECT id, code_hash, attempts FROM otp_codes
     WHERE identifier = $1 AND consumed = false AND expires_at > now()
     ORDER BY id DESC LIMIT 1`,
    [id.value]
  );
  const otp = otps[0];
  if (!otp || otp.attempts >= 5) throw new HttpError(400, 'Code expired. Request a new one.');

  const expected = Buffer.from(otp.code_hash, 'hex');
  const actual = Buffer.from(hashOtp(id.value, code), 'hex');
  if (!crypto.timingSafeEqual(expected, actual)) {
    await query('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1', [otp.id]);
    throw new HttpError(400, 'Incorrect code');
  }

  const col = id.type === 'email' ? 'email' : 'phone';
  let { rows: users } = await query(`SELECT * FROM users WHERE ${col} = $1`, [id.value]);

  if (!users.length) {
    const username = String(req.body.username || '').trim().toLowerCase();
    if (!username) return res.json({ needs_username: true });
    if (!/^[a-z0-9_.]{3,30}$/.test(username)) {
      throw new HttpError(400, 'Username: 3-30 chars, letters, numbers, _ and . only');
    }
    try {
      ({ rows: users } = await query(
        `INSERT INTO users (username, ${col}, display_name) VALUES ($1, $2, $3) RETURNING *`,
        [username, id.value, String(req.body.display_name || username).slice(0, 60)]
      ));
    } catch (e) {
      if (e.code === '23505') throw new HttpError(409, 'Username already taken');
      throw e;
    }
  }

  await query('UPDATE otp_codes SET consumed = true WHERE id = $1', [otp.id]);
  const user = users[0];
  const token = await createSession(user.id);
  res.json({ token, user: publicUser(user) });
});

router.post('/auth/logout', requireAuth, async (req, res) => {
  await query('UPDATE sessions SET revoked_at = now() WHERE id = $1', [req.sessionId]);
  res.json({ ok: true });
});

router.post('/auth/logout-all', requireAuth, async (req, res) => {
  await query('UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL', [req.userId]);
  res.json({ ok: true });
});

export function publicUser(u) {
  return {
    id: u.id,
    username: u.username,
    display_name: u.display_name,
    bio: u.bio,
    avatar_url: u.avatar_url,
    email: u.email || null,
    phone: u.phone || null,
  };
}

export default router;
