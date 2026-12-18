import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { colors, common } from '../theme';
import PostCard from '../components/PostCard';
import StoriesBar from '../components/StoriesBar';

export default function FeedScreen({ navigation }) {
  const [scope, setScope] = useState('following');
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [activeId, setActiveId] = useState(null);

  const load = useCallback(async (reset) => {
    if (loading && !reset) return;
    setLoading(true);
    try {
      const q = new URLSearchParams();
      if (scope === 'explore') q.set('scope', 'explore');
      if (!reset && cursor) q.set('cursor', cursor);
      const r = await api.get(`/feed?${q}`);
      setItems((prev) => (reset ? r.items : [...prev, ...r.items]));
      setCursor(r.next_cursor);
    } catch { /* keep what we have */ } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [scope, cursor, loading]);

  useEffect(() => { setCursor(null); load(true); /* eslint-disable-next-line */ }, [scope]);

  const onViewable = useRef(({ viewableItems }) => {
    const first = viewableItems.find((v) => v.isViewable);
    setActiveId(first ? first.item.id : null);
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  return (
    <SafeAreaView style={common.screen} edges={['top']}>
      <View style={[common.row, { paddingHorizontal: 14, paddingVertical: 8 }]}>
        <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800', flex: 1 }}>Vibe</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Search', { mode: 'profile' })}>
          <Ionicons name="search" size={24} color={colors.text} />
        </TouchableOpacity>
      </View>
      <View style={[common.row, { paddingHorizontal: 14, gap: 8, paddingBottom: 6 }]}>
        {['following', 'explore'].map((s) => (
          <TouchableOpacity
            key={s} onPress={() => setScope(s)}
            style={{ paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16, backgroundColor: scope === s ? colors.text : colors.card }}
          >
            <Text style={{ color: scope === s ? '#000' : colors.text, fontWeight: '600', textTransform: 'capitalize' }}>{s}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <FlatList
        data={items}
        keyExtractor={(p) => String(p.id)}
        ListHeaderComponent={<StoriesBar />}
        renderItem={({ item }) => <PostCard post={item} active={item.id === activeId} />}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={viewConfig}
        onEndReached={() => cursor && load(false)}
        onEndReachedThreshold={0.6}
        refreshing={refreshing}
        onRefresh={() => { setRefreshing(true); setCursor(null); load(true); }}
        windowSize={5}
        ListFooterComponent={loading ? <ActivityIndicator color={colors.primary} style={{ margin: 20 }} /> : null}
        ListEmptyComponent={
          !loading ? (
            <Text style={[common.muted, { textAlign: 'center', marginTop: 60, paddingHorizontal: 30 }]}>
              {scope === 'following' ? 'Follow people or switch to Explore to see posts.' : 'No posts yet. Be the first!'}
            </Text>
          ) : null
        }
      />
    </SafeAreaView>
  );
}
