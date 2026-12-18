import { Router } from 'express';
import { query, getOrCreateConversation, POST_SELECT, POST_FROM } from '../db.js';
import { HttpError, requireAuth } from '../auth.js';
import { pushToUser } from '../ws.js';

const router = Router();

async function assertMember(convId, userId) {
  const { rows } = await query(
    'SELECT user_a, user_b FROM conversations WHERE id = $1 AND (user_a = $2 OR user_b = $2)',
    [convId, userId]
  );
  if (!rows.length) throw new HttpError(404, 'Conversation not found');
  return rows[0].user_a === userId ? rows[0].user_b : rows[0].user_a; // the other participant
}

router.get('/conversations', requireAuth, async (req, res) => {
  const { rows } = await query(
    `SELECT c.id,
       o.id AS user_id, o.username, o.display_name, o.avatar_url,
       lm.body AS last_body, lm.post_id AS last_post_id, lm.created_at AS last_at, lm.sender_id AS last_sender_id,
       (SELECT count(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> $1 AND m.read_at IS NULL)::int AS unread
     FROM conversations c
     JOIN users o ON o.id = CASE WHEN c.user_a = $1 THEN c.user_b ELSE c.user_a END
     JOIN LATERAL (SELECT * FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) lm ON true
     WHERE c.user_a = $1 OR c.user_b = $1
     ORDER BY lm.created_at DESC`,
    [req.userId]
  );
  res.json({ items: rows });
});

// Start (or fetch) a direct conversation with another user
router.post('/conversations', requireAuth, async (req, res) => {
  const other = Number(req.body.user_id);
  if (!other || other === req.userId) throw new HttpError(400, 'Invalid user');
  const { rows } = await query('SELECT id, username, display_name, avatar_url FROM users WHERE id = $1', [other]);
  if (!rows.length) throw new HttpError(404, 'User not found');
  const id = await getOrCreateConversation(req.userId, other);
  res.json({ conversation: { id, user: rows[0] } });
});

router.get('/conversations/:id/messages', requireAuth, async (req, res) => {
  const convId = Number(req.params.id);
  await assertMember(convId, req.userId);
  const before = Number(req.query.before) || Number.MAX_SAFE_INTEGER;
  const { rows } = await query(
    `SELECT m.id, m.sender_id, m.body, m.post_id, m.created_at, m.read_at,
       CASE WHEN m.post_id IS NULL THEN NULL ELSE (
         SELECT row_to_json(x) FROM (SELECT ${POST_SELECT} ${POST_FROM} WHERE p.id = m.post_id) x
       ) END AS post
     FROM messages m WHERE m.conversation_id = $2 AND m.id < $3 ORDER BY m.id DESC LIMIT 40`,
    [req.userId, convId, before]
  );
  res.json({ items: rows.reverse(), has_more: rows.length === 40 });
});

router.post('/conversations/:id/messages', requireAuth, async (req, res) => {
  const convId = Number(req.params.id);
  const other = await assertMember(convId, req.userId);
  const body = String(req.body.body || '').trim().slice(0, 4000);
  const postId = req.body.post_id ? Number(req.body.post_id) : null;
  if (!body && !postId) throw new HttpError(400, 'Message is empty');

  const { rows } = await query(
    `INSERT INTO messages (conversation_id, sender_id, body, post_id) VALUES ($1, $2, $3, $4) RETURNING *`,
    [convId, req.userId, body, postId]
  );
  const message = rows[0];
  pushToUser(other, { type: 'message', conversation_id: convId, message });
  pushToUser(req.userId, { type: 'message', conversation_id: convId, message }); // other devices
  res.status(201).json({ message });
});

router.post('/conversations/:id/read', requireAuth, async (req, res) => {
  const convId = Number(req.params.id);
  const other = await assertMember(convId, req.userId);
  await query(
    `UPDATE messages SET read_at = now() WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL`,
    [convId, req.userId]
  );
  pushToUser(other, { type: 'read', conversation_id: convId, by: req.userId });
  res.json({ ok: true });
});

export default router;
