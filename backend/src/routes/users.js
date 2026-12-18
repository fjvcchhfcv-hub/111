import { Router } from 'express';
import { query, POST_SELECT, POST_FROM } from '../db.js';
import { HttpError, requireAuth, optionalAuth } from '../auth.js';
import { upload, mediaUrl } from '../upload.js';
import { publicUser } from './auth.js';

const router = Router();

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [req.userId]);
  res.json({ user: publicUser(rows[0]) });
});

router.patch('/me', requireAuth, async (req, res) => {
  const { display_name, bio, username } = req.body;
  if (username !== undefined && !/^[a-z0-9_.]{3,30}$/.test(String(username).toLowerCase())) {
    throw new HttpError(400, 'Invalid username');
  }
  try {
    const { rows } = await query(
      `UPDATE users SET
         display_name = COALESCE($2, display_name),
         bio = COALESCE($3, bio),
         username = COALESCE($4, username)
       WHERE id = $1 RETURNING *`,
      [req.userId, display_name?.slice(0, 60) ?? null, bio?.slice(0, 300) ?? null, username?.toLowerCase() ?? null]
    );
    res.json({ user: publicUser(rows[0]) });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'Username already taken');
    throw e;
  }
});

router.post('/me/avatar', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file || !req.file.mimetype.startsWith('image/')) throw new HttpError(400, 'Image required');
  const { rows } = await query('UPDATE users SET avatar_url = $2 WHERE id = $1 RETURNING *', [
    req.userId,
    mediaUrl(req.file.filename),
  ]);
  res.json({ user: publicUser(rows[0]) });
});

router.get('/me/saved', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT ${POST_SELECT} ${POST_FROM}
     JOIN saves sv ON sv.post_id = p.id AND sv.user_id = $1
     ORDER BY sv.created_at DESC LIMIT 60`,
    [req.userId]
  );
  res.json({ items: rows });
});

router.get('/users/search', optionalAuth, async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) return res.json({ items: [] });
  const like = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
  const { rows } = await query(
    `SELECT id, username, display_name, avatar_url FROM users
     WHERE username::text ILIKE $1 OR display_name ILIKE $1
     ORDER BY (username::text ILIKE $2) DESC, username LIMIT 25`,
    [like, `${q}%`]
  );
  res.json({ items: rows });
});

router.get('/users/:username', optionalAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.username, u.display_name, u.bio, u.avatar_url,
       (SELECT count(*) FROM follows WHERE followee_id = u.id)::int AS followers_count,
       (SELECT count(*) FROM follows WHERE follower_id = u.id)::int AS following_count,
       (SELECT count(*) FROM posts WHERE user_id = u.id)::int AS posts_count,
       EXISTS (SELECT 1 FROM follows WHERE follower_id = $2 AND followee_id = u.id) AS is_following
     FROM users u WHERE u.username = $1`,
    [req.params.username, req.userId]
  );
  if (!rows.length) throw new HttpError(404, 'User not found');
  res.json({ user: rows[0] });
});

router.get('/users/:username/posts', optionalAuth, async (req, res) => {
  const cursor = Number(req.query.cursor) || Number.MAX_SAFE_INTEGER;
  const { rows } = await query(
    `SELECT ${POST_SELECT} ${POST_FROM}
     WHERE u.username = $2 AND p.id < $3 ORDER BY p.id DESC LIMIT 30`,
    [req.userId, req.params.username, cursor]
  );
  res.json({ items: rows, next_cursor: rows.length === 30 ? rows[rows.length - 1].id : null });
});

router.post('/users/:id/follow', requireAuth, async (req, res) => {
  const target = Number(req.params.id);
  if (target === req.userId) throw new HttpError(400, 'Cannot follow yourself');
  await query(
    `INSERT INTO follows (follower_id, followee_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.userId, target]
  );
  res.json({ ok: true, is_following: true });
});

router.delete('/users/:id/follow', requireAuth, async (req, res) => {
  await query('DELETE FROM follows WHERE follower_id = $1 AND followee_id = $2', [req.userId, Number(req.params.id)]);
  res.json({ ok: true, is_following: false });
});

export default router;
