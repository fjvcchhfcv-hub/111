import { useState, useCallback, useRef, useEffect } from 'react';
import { api } from '../api';

// Optimistic like/save + one-time view recording for a post.
export default function usePostActions(initial) {
  const [post, setPost] = useState(initial);
  const viewed = useRef(false);

  useEffect(() => setPost(initial), [initial]);

  const toggleLike = useCallback(async () => {
    const was = post.liked;
    setPost((p) => ({ ...p, liked: !was, likes_count: p.likes_count + (was ? -1 : 1) }));
    try {
      await (was ? api.del(`/posts/${post.id}/like`) : api.post(`/posts/${post.id}/like`));
    } catch {
      setPost((p) => ({ ...p, liked: was, likes_count: p.likes_count + (was ? 1 : -1) }));
    }
  }, [post.id, post.liked]);

  const toggleSave = useCallback(async () => {
    const was = post.saved;
    setPost((p) => ({ ...p, saved: !was }));
    try {
      await (was ? api.del(`/posts/${post.id}/save`) : api.post(`/posts/${post.id}/save`));
    } catch {
      setPost((p) => ({ ...p, saved: was }));
    }
  }, [post.id, post.saved]);

  const recordView = useCallback(async () => {
    if (viewed.current) return;
    viewed.current = true;
    try {
      const { counted } = await api.post(`/posts/${post.id}/view`);
      if (counted) setPost((p) => ({ ...p, views_count: p.views_count + 1 }));
    } catch { /* non-critical */ }
  }, [post.id]);

  const countShare = useCallback(() => setPost((p) => ({ ...p, shares_count: p.shares_count + 1 })), []);

  return { post, toggleLike, toggleSave, recordView, countShare };
}
