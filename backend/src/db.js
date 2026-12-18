import pg from 'pg';

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });

export const query = (text, params) => pool.query(text, params);

// Shared SELECT for posts. $1 must be the viewer's user id.
export const POST_SELECT = `
  p.id, p.kind, p.media_url, p.thumb_url, p.caption, p.remix_of, p.created_at,
  p.views_count::int AS views_count, p.shares_count::int AS shares_count,
  u.id AS user_id, u.username, u.display_name, u.avatar_url,
  (SELECT count(*) FROM likes l WHERE l.post_id = p.id)::int AS likes_count,
  (SELECT count(*) FROM comments c WHERE c.post_id = p.id)::int AS comments_count,
  (SELECT count(*) FROM posts r WHERE r.remix_of = p.id)::int AS remixes_count,
  (SELECT ou.username FROM posts op JOIN users ou ON ou.id = op.user_id WHERE op.id = p.remix_of) AS remix_of_username,
  EXISTS (SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = $1) AS liked,
  EXISTS (SELECT 1 FROM saves s WHERE s.post_id = p.id AND s.user_id = $1) AS saved
`;

export const POST_FROM = `FROM posts p JOIN users u ON u.id = p.user_id`;

export async function getOrCreateConversation(a, b) {
  const [ua, ub] = a < b ? [a, b] : [b, a];
  const { rows } = await query(
    `INSERT INTO conversations (user_a, user_b) VALUES ($1, $2)
     ON CONFLICT (user_a, user_b) DO UPDATE SET user_a = EXCLUDED.user_a
     RETURNING id`,
    [ua, ub]
  );
  return rows[0].id;
}
