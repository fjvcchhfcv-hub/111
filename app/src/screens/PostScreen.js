import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, TouchableOpacity, Alert } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';
import { compact } from '../util';
import PostCard from '../components/PostCard';

export default function PostScreen({ route, navigation }) {
  const { postId } = route.params;
  const { user } = useAuth();
  const [post, setPost] = useState(null);
  const [stats, setStats] = useState(null);
  const [daily, setDaily] = useState([]);
  const [remixes, setRemixes] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { post: p } = await api.get(`/posts/${postId}`);
        setPost(p);
        setRemixes((await api.get(`/posts/${postId}/remixes`)).items);
        if (p.user_id === user.id) {
          const s = await api.get(`/posts/${postId}/stats`);
          setStats(s.stats);
          setDaily(s.daily_views);
        }
      } catch (e) {
        setError(e.message);
      }
    })();
  }, [postId, user.id]);

  const remove = async () => {
    try {
      await api.del(`/posts/${postId}`);
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    }
  };

  const confirmRemove = () => {
    if (typeof window !== 'undefined' && window.confirm) {
      if (window.confirm('Delete this post?')) remove();
    } else {
      Alert.alert('Delete post?', 'This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: remove },
      ]);
    }
  };

  if (error) return <View style={common.screen}><Text style={[common.error, { margin: 20 }]}>{error}</Text></View>;
  if (!post) return <View style={common.screen} />;

  const maxDaily = Math.max(1, ...daily.map((d) => d.views));

  return (
    <ScrollView style={common.screen}>
      <PostCard post={post} active />

      {stats && (
        <View style={{ padding: 16, gap: 12 }}>
          <Text style={[common.text, { fontWeight: '700', fontSize: 17 }]}>Insights</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {Object.entries(stats).map(([k, v]) => (
              <View key={k} style={{ backgroundColor: colors.card, borderRadius: 10, padding: 12, minWidth: 96 }}>
                <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{compact(v)}</Text>
                <Text style={[common.muted, { textTransform: 'capitalize' }]}>{k}</Text>
              </View>
            ))}
          </View>
          {daily.length > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 70, gap: 4 }}>
              {daily.map((d) => (
                <View key={d.day} style={{ flex: 1, height: Math.max(4, (d.views / maxDaily) * 70), backgroundColor: colors.primary, borderRadius: 3 }} />
              ))}
            </View>
          )}
          <TouchableOpacity onPress={confirmRemove} style={common.buttonGhost}>
            <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete post</Text>
          </TouchableOpacity>
        </View>
      )}

      {remixes.length > 0 && (
        <View style={{ padding: 16 }}>
          <Text style={[common.text, { fontWeight: '700', marginBottom: 8 }]}>Remixes</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {remixes.map((r) => (
              <TouchableOpacity key={r.id} onPress={() => navigation.push('Post', { postId: r.id })} style={{ marginRight: 8 }}>
                <Image source={{ uri: r.thumb_url || r.media_url }} style={{ width: 90, height: 140, borderRadius: 8, backgroundColor: colors.card }} />
                <Text style={[common.muted, { marginTop: 2 }]}>@{r.username}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
    </ScrollView>
  );
}
