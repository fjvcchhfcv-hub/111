import { Router } from 'express';
import { query, POST_SELECT, POST_FROM, getOrCreateConversation } from '../db.js';
import { HttpError, requireAuth, optionalAuth } from '../auth.js';
import { upload, mediaUrl, isVideo, makeThumbnail } from '../upload.js';
import { pushToUser } from '../ws.js';

const router = Router();
const PAGE = 20;
const cursorOf = (req) => Number(req.query.cursor) || Number.MAX_SAFE_INTEGER;
const page = (rows) => ({ items: rows, next_cursor: rows.length === PAGE ? rows[rows.length - 1].id : null });

// Create a post. multipart: file, caption, kind (video|photo|reel), remix_of (optional post id)
router.post('/posts', requireAuth, upload.single('file'), async (req, res) => {
  const file = req.file;
  if (!file) throw new HttpError(400, 'File required');
  let kind = String(req.body.kind || (isVideo(file) ? 'video' : 'photo'));
  if (!['video', 'photo', 'reel'].includes(kind)) throw new HttpError(400, 'Invalid kind');
  if (kind === 'photo' && isVideo(file)) throw new HttpError(400, 'Photo posts need an image');
  if (kind !== 'photo' && !isVideo(file)) throw new HttpError(400, 'Video and reel posts need a video');

  let remixOf = null;
  if (req.body.remix_of) {
    const { rows } = await query('SELECT id FROM posts WHERE id = $1', [Number(req.body.remix_of)]);
    if (!rows.length) throw new HttpError(404, 'Original post not found');
    remixOf = rows[0].id;
  }

  const thumb = isVideo(file) ? await makeThumbnail(file) : mediaUrl(file.filename);
  const { rows } = await query(
    `INSERT INTO posts (user_id, kind, media_url, thumb_url, caption, remix_of)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [req.userId, kind, mediaUrl(file.filename), thumb, String(req.body.caption || '').slice(0, 2200), remixOf]
  );
  const post = await loadPost(rows[0].id, req.userId);
  res.status(201).json({ post });
});

// Home feed: people you follow + yourself. ?scope=explore shows everyone.
router.get('/feed', requireAuth, async (req, res) => {
  const explore = req.query.scope === 'explore';
  const { rows } = await query(
    `SELECT ${POST_SELECT} ${POST_FROM}
     WHERE p.kind <> 'reel' AND p.id < $2
       AND ($3 OR p.user_id = $1 OR p.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1))
     ORDER BY p.id DESC LIMIT ${PAGE}`,
    [req.userId, cursorOf(req), explore]
  );
  res.json(page(rows));
});

// Reels: short vertical videos from everyone, newest first.
router.get('/reels', optionalAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT ${POST_SELECT} ${POST_FROM} WHERE p.kind = 'reel' AND p.id < $2 ORDER BY p.id DESC LIMIT ${PAGE}`,
    [req.userId, cursorOf(req)]
  );
  res.json(page(rows));
});

router.get('/posts/:id', optionalAuth, async (req, res) => {
  const post = await loadPost(Number(req.params.id), req.userId);
  if (!post) throw new HttpError(404, 'Post not found');
  res.json({ post });
});

router.delete('/posts/:id', requireAuth, async (req, res) => {
  const { rowCount } = await query('DELETE FROM posts WHERE id = $1 AND user_id = $2', [Number(req.params.id), req.userId]);
  if (!rowCount) throw new HttpError(404, 'Post not found');
  res.json({ ok: true });
});

// Posts that remix this one
router.get('/posts/:id/remixes', optionalAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT ${POST_SELECT} ${POST_FROM} WHERE p.remix_of = $2 ORDER BY p.id DESC LIMIT 50`,
    [req.userId, Number(req.params.id)]
  );
  res.json({ items: rows });
});

// Count one view per viewer per post per day
router.post('/posts/:id/view', optionalAuth, async (req, res) => {
  const postId = Number(req.params.id);
  const viewer = req.userId ? `u${req.userId}` : `ip:${req.ip}`;
  const ins = await query(
    `INSERT INTO views (post_id, viewer) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [postId, viewer]
  );
  if (ins.rowCount) await query('UPDATE posts SET views_count = views_count + 1 WHERE id = $1', [postId]);
  res.json({ counted: ins.rowCount > 0 });
});

router.post('/posts/:id/like', requireAuth, async (req, res) => {
  await query('INSERT INTO likes (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.userId, Number(req.params.id)]);
  res.json({ ok: true, liked: true });
});
router.delete('/posts/:id/like', requireAuth, async (req, res) => {
  await query('DELETE FROM likes WHERE user_id = $1 AND post_id = $2', [req.userId, Number(req.params.id)]);
  res.json({ ok: true, liked: false });
});

router.post('/posts/:id/save', requireAuth, async (req, res) => {
  await query('INSERT INTO saves (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.userId, Number(req.params.id)]);
  res.json({ ok: true, saved: true });
});
router.delete('/posts/:id/save', requireAuth, async (req, res) => {
  await query('DELETE FROM saves WHERE user_id = $1 AND post_id = $2', [req.userId, Number(req.params.id)]);
  res.json({ ok: true, saved: false });
});

// Share: counts a share; with { to_user_id } it also sends the post as a direct message.
router.post('/posts/:id/share', requireAuth, async (req, res) => {
  const postId = Number(req.params.id);
  const to = req.body.to_user_id ? Number(req.body.to_user_id) : null;
  await query('INSERT INTO shares (post_id, user_id, to_user_id) VALUES ($1, $2, $3)', [postId, req.userId, to]);
  await query('UPDATE posts SET shares_count = shares_count + 1 WHERE id = $1', [postId]);

  if (to && to !== req.userId) {
    const convId = await getOrCreateConversation(req.userId, to);
    const { rows } = await query(
      `INSERT INTO messages (conversation_id, sender_id, body, post_id) VALUES ($1, $2, $3, $4) RETURNING *`,
      [convId, req.userId, String(req.body.message || ''), postId]
    );
    pushToUser(to, { type: 'message', conversation_id: convId, message: rows[0] });
  }
  res.json({ ok: true });
});

router.get('/posts/:id/comments', optionalAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT c.id, c.body, c.parent_id, c.created_at, u.id AS user_id, u.username, u.avatar_url
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.post_id = $1 ORDER BY c.id ASC LIMIT 200`,
    [Number(req.params.id)]
  );
  res.json({ items: rows });
});

router.post('/posts/:id/comments', requireAuth, async (req, res) => {
  const body = String(req.body.body || '').trim().slice(0, 1000);
  if (!body) throw new HttpError(400, 'Comment is empty');
  const { rows } = await query(
    `INSERT INTO comments (post_id, user_id, parent_id, body) VALUES ($1, $2, $3, $4) RETURNING id, body, parent_id, created_at`,
    [Number(req.params.id), req.userId, req.body.parent_id ? Number(req.body.parent_id) : null, body]
  );
  const { rows: u } = await query('SELECT id AS user_id, username, avatar_url FROM users WHERE id = $1', [req.userId]);
  res.status(201).json({ comment: { ...rows[0], ...u[0] } });
});

router.delete('/comments/:id', requireAuth, async (req, res) => {
  // Comment author or the post owner can delete
  const { rowCount } = await query(
    `DELETE FROM comments c USING posts p
     WHERE c.id = $1 AND p.id = c.post_id AND (c.user_id = $2 OR p.user_id = $2)`,
    [Number(req.params.id), req.userId]
  );
  if (!rowCount) throw new HttpError(404, 'Comment not found');
  res.json({ ok: true });
});

// Owner-only insights
router.get('/posts/:id/stats', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT p.views_count::int AS views, p.shares_count::int AS shares,
       (SELECT count(*) FROM likes WHERE post_id = p.id)::int AS likes,
       (SELECT count(*) FROM comments WHERE post_id = p.id)::int AS comments,
       (SELECT count(*) FROM saves WHERE post_id = p.id)::int AS saves,
       (SELECT count(*) FROM posts WHERE remix_of = p.id)::int AS remixes
     FROM posts p WHERE p.id = $1 AND p.user_id = $2`,
    [Number(req.params.id), req.userId]
  );
  if (!rows.length) throw new HttpError(404, 'Post not found');
  const { rows: daily } = await query(
    `SELECT day, count(*)::int AS views FROM views WHERE post_id = $1 AND day > CURRENT_DATE - 14 GROUP BY day ORDER BY day`,
    [Number(req.params.id)]
  );
  res.json({ stats: rows[0], daily_views: daily });
});

async function loadPost(id, viewerId) {
  const { rows } = await query(`SELECT ${POST_SELECT} ${POST_FROM} WHERE p.id = $2`, [viewerId, id]);
  return rows[0] || null;
}

export default router;
