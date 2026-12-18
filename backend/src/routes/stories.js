import { Router } from 'express';
import { query } from '../db.js';
import { HttpError, requireAuth } from '../auth.js';
import { upload, mediaUrl, isVideo } from '../upload.js';

const router = Router();

router.post('/stories', requireAuth, upload.single('file'), async (req, res) => {
  if (!req.file) throw new HttpError(400, 'File required');
  const { rows } = await query(
    `INSERT INTO stories (user_id, kind, media_url) VALUES ($1, $2, $3) RETURNING id, kind, media_url, created_at, expires_at`,
    [req.userId, isVideo(req.file) ? 'video' : 'photo', mediaUrl(req.file.filename)]
  );
  res.status(201).json({ story: rows[0] });
});

// Active stories from people you follow (and yourself), grouped by author. Unseen authors first.
router.get('/stories', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT s.id, s.kind, s.media_url, s.created_at, s.expires_at,
       u.id AS user_id, u.username, u.avatar_url,
       EXISTS (SELECT 1 FROM story_views v WHERE v.story_id = s.id AND v.user_id = $1) AS seen
     FROM stories s JOIN users u ON u.id = s.user_id
     WHERE s.expires_at > now()
       AND (s.user_id = $1 OR s.user_id IN (SELECT followee_id FROM follows WHERE follower_id = $1))
     ORDER BY s.user_id, s.created_at`,
    [req.userId]
  );
  const byUser = new Map();
  for (const r of rows) {
    if (!byUser.has(r.user_id)) {
      byUser.set(r.user_id, { user_id: r.user_id, username: r.username, avatar_url: r.avatar_url, stories: [] });
    }
    byUser.get(r.user_id).stories.push({
      id: r.id, kind: r.kind, media_url: r.media_url, created_at: r.created_at, seen: r.seen,
    });
  }
  const groups = [...byUser.values()].map((g) => ({ ...g, all_seen: g.stories.every((s) => s.seen) }));
  groups.sort((a, b) => {
    if (a.user_id === req.userId) return -1;
    if (b.user_id === req.userId) return 1;
    return Number(a.all_seen) - Number(b.all_seen);
  });
  res.json({ items: groups });
});

router.post('/stories/:id/view', requireAuth, async (req, res) => {
  await query('INSERT INTO story_views (story_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
    Number(req.params.id), req.userId,
  ]);
  res.json({ ok: true });
});

// Story owner sees who viewed
router.get('/stories/:id/viewers', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT u.id, u.username, u.avatar_url, v.created_at
     FROM story_views v JOIN stories s ON s.id = v.story_id JOIN users u ON u.id = v.user_id
     WHERE v.story_id = $1 AND s.user_id = $2 ORDER BY v.created_at DESC`,
    [Number(req.params.id), req.userId]
  );
  res.json({ items: rows });
});

export default router;
