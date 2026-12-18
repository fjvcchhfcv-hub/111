import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { api } from '../api';
import { colors, common } from '../theme';
import { compact } from '../util';
import Avatar from '../components/Avatar';
import VideoPlayer from '../components/VideoPlayer';
import ShareModal from '../components/ShareModal';
import usePostActions from '../components/usePostActions';

export default function ReelsScreen() {
  const focused = useIsFocused();
  const [height, setHeight] = useState(0);
  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(false);
  const [activeId, setActiveId] = useState(null);

  const load = useCallback(async (reset) => {
    if (loading) return;
    setLoading(true);
    try {
      const r = await api.get(`/reels${!reset && cursor ? `?cursor=${cursor}` : ''}`);
      setItems((prev) => (reset ? r.items : [...prev, ...r.items]));
      setCursor(r.next_cursor);
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [cursor, loading]);

  useEffect(() => { load(true); /* eslint-disable-next-line */ }, []);

  const onViewable = useRef(({ viewableItems }) => {
    const v = viewableItems.find((x) => x.isViewable);
    if (v) setActiveId(v.item.id);
  }).current;
  const viewConfig = useRef({ itemVisiblePercentThreshold: 80 }).current;

  return (
    <View style={common.screen} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {height > 0 && (
        <FlatList
          data={items}
          keyExtractor={(p) => String(p.id)}
          pagingEnabled
          snapToInterval={height}
          decelerationRate="fast"
          showsVerticalScrollIndicator={false}
          getItemLayout={(_, i) => ({ length: height, offset: height * i, index: i })}
          renderItem={({ item }) => <ReelItem post={item} height={height} active={focused && item.id === activeId} />}
          onViewableItemsChanged={onViewable}
          viewabilityConfig={viewConfig}
          onEndReached={() => cursor && load(false)}
          onEndReachedThreshold={1}
          windowSize={3}
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          ListEmptyComponent={
            !loading ? <Text style={[common.muted, { textAlign: 'center', marginTop: height / 2 - 20 }]}>No reels yet. Create one with +</Text> : null
          }
        />
      )}
    </View>
  );
}

function ReelItem({ post: initial, height, active }) {
  const nav = useNavigation();
  const { post, toggleLike, toggleSave, recordView, countShare } = usePostActions(initial);
  const [paused, setPaused] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  useEffect(() => { if (active) recordView(); else setPaused(false); }, [active, recordView]);

  return (
    <View style={{ height, backgroundColor: '#000' }}>
      <Pressable style={StyleSheet.absoluteFill} onPress={() => setPaused((p) => !p)}>
        <VideoPlayer uri={post.media_url} active={active} paused={paused} fit="cover" style={StyleSheet.absoluteFill} />
      </Pressable>
      {paused ? <Ionicons name="play" size={70} color="rgba(255,255,255,0.8)" style={styles.playIcon} pointerEvents="none" /> : null}

      <View style={styles.rail}>
        <RailButton icon={post.liked ? 'heart' : 'heart-outline'} color={post.liked ? colors.like : '#fff'} label={compact(post.likes_count)} onPress={toggleLike} />
        <RailButton icon="chatbubble-outline" label={compact(post.comments_count)} onPress={() => nav.navigate('Comments', { postId: post.id })} />
        <RailButton icon="paper-plane-outline" label={compact(post.shares_count)} onPress={() => setShareOpen(true)} />
        <RailButton icon="git-branch-outline" label={compact(post.remixes_count)} onPress={() => nav.navigate('Upload', { remixOf: post.id, remixUser: post.username, mode: 'reel' })} />
        <RailButton icon={post.saved ? 'bookmark' : 'bookmark-outline'} onPress={toggleSave} />
      </View>

      <View style={styles.info} pointerEvents="box-none">
        <TouchableOpacity style={common.row} onPress={() => nav.navigate('UserProfile', { username: post.username })}>
          <Avatar uri={post.avatar_url} name={post.username} size={34} />
          <Text style={styles.user}>{post.username}</Text>
        </TouchableOpacity>
        {post.remix_of_username ? <Text style={styles.sub}>Remix of @{post.remix_of_username}</Text> : null}
        {post.caption ? <Text style={styles.caption} numberOfLines={3}>{post.caption}</Text> : null}
        <Text style={styles.sub}>{compact(post.views_count)} views</Text>
      </View>

      <ShareModal post={post} visible={shareOpen} onClose={() => setShareOpen(false)} onShared={countShare} />
    </View>
  );
}

function RailButton({ icon, label, color = '#fff', onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={{ alignItems: 'center', marginBottom: 18 }}>
      <Ionicons name={icon} size={32} color={color} />
      {label !== undefined ? <Text style={{ color: '#fff', fontSize: 12, marginTop: 2 }}>{label}</Text> : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  rail: { position: 'absolute', right: 10, bottom: 40, alignItems: 'center' },
  info: { position: 'absolute', left: 12, right: 80, bottom: 36, gap: 6 },
  user: { color: '#fff', fontWeight: '700', marginLeft: 8, fontSize: 15 },
  caption: { color: '#fff', fontSize: 14 },
  sub: { color: 'rgba(255,255,255,0.75)', fontSize: 12 },
  playIcon: { position: 'absolute', alignSelf: 'center', top: '45%' },
});
