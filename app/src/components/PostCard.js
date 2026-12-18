import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, common } from '../theme';
import { compact, timeAgo } from '../util';
import Avatar from './Avatar';
import VideoPlayer from './VideoPlayer';
import ShareModal from './ShareModal';
import usePostActions from './usePostActions';

export default function PostCard({ post: initial, active }) {
  const nav = useNavigation();
  const { width } = useWindowDimensions();
  const size = Math.min(width, 640);
  const { post, toggleLike, toggleSave, recordView, countShare } = usePostActions(initial);
  const [shareOpen, setShareOpen] = useState(false);
  const isVideo = post.kind !== 'photo';

  // Count a view the first time a video becomes the active item; photos count when rendered active.
  React.useEffect(() => { if (active) recordView(); }, [active, recordView]);

  const openProfile = () => nav.navigate('UserProfile', { username: post.username });
  const remix = () => nav.navigate('Upload', { remixOf: post.id, remixUser: post.username });

  return (
    <View style={{ marginBottom: 18, alignSelf: 'center', width: size }}>
      <TouchableOpacity onPress={openProfile} style={[common.row, { padding: 10 }]}>
        <Avatar uri={post.avatar_url} name={post.username} size={34} />
        <View style={{ marginLeft: 10, flex: 1 }}>
          <Text style={[common.text, { fontWeight: '700' }]}>{post.username}</Text>
          {post.remix_of_username ? (
            <Text style={common.muted}>Remix of @{post.remix_of_username}</Text>
          ) : null}
        </View>
        <Text style={common.muted}>{timeAgo(post.created_at)}</Text>
      </TouchableOpacity>

      {isVideo ? (
        <VideoPlayer
          uri={post.media_url} active={!!active} muted controls
          fit="contain" style={{ width: size, height: size * (post.kind === 'reel' ? 1.5 : 0.5625), backgroundColor: '#000' }}
        />
      ) : (
        <Image source={{ uri: post.media_url }} style={{ width: size, height: size, backgroundColor: colors.card }} resizeMode="cover" />
      )}

      <View style={[common.row, { padding: 10 }]}>
        <TouchableOpacity onPress={toggleLike} style={styles.act}>
          <Ionicons name={post.liked ? 'heart' : 'heart-outline'} size={26} color={post.liked ? colors.like : colors.text} />
          <Text style={styles.count}>{compact(post.likes_count)}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => nav.navigate('Comments', { postId: post.id })} style={styles.act}>
          <Ionicons name="chatbubble-outline" size={24} color={colors.text} />
          <Text style={styles.count}>{compact(post.comments_count)}</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShareOpen(true)} style={styles.act}>
          <Ionicons name="paper-plane-outline" size={24} color={colors.text} />
          <Text style={styles.count}>{compact(post.shares_count)}</Text>
        </TouchableOpacity>
        {isVideo ? (
          <TouchableOpacity onPress={remix} style={styles.act}>
            <Ionicons name="git-branch-outline" size={24} color={colors.text} />
            <Text style={styles.count}>{compact(post.remixes_count)}</Text>
          </TouchableOpacity>
        ) : null}
        <View style={{ flex: 1 }} />
        <TouchableOpacity onPress={toggleSave}>
          <Ionicons name={post.saved ? 'bookmark' : 'bookmark-outline'} size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={{ paddingHorizontal: 12 }}>
        <TouchableOpacity onPress={() => nav.navigate('Post', { postId: post.id })}>
          <Text style={common.muted}>{compact(post.views_count)} views</Text>
        </TouchableOpacity>
        {post.caption ? (
          <Text style={[common.text, { marginTop: 4 }]}>
            <Text style={{ fontWeight: '700' }}>{post.username} </Text>
            {post.caption}
          </Text>
        ) : null}
      </View>

      <ShareModal post={post} visible={shareOpen} onClose={() => setShareOpen(false)} onShared={countShare} />
    </View>
  );
}

const styles = StyleSheet.create({
  act: { flexDirection: 'row', alignItems: 'center', marginRight: 16 },
  count: { color: colors.text, marginLeft: 5, fontSize: 13 },
});
