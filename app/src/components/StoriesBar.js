import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, Modal, Image, StyleSheet, Pressable, useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useIsFocused } from '@react-navigation/native';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';
import Avatar from './Avatar';
import VideoPlayer from './VideoPlayer';

const PHOTO_MS = 5000;
const VIDEO_MS = 15000;

export default function StoriesBar() {
  const nav = useNavigation();
  const focused = useIsFocused();
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [open, setOpen] = useState(null); // index of group being viewed

  const load = useCallback(async () => {
    try { setGroups((await api.get('/stories')).items); } catch { /* ignore */ }
  }, []);
  useEffect(() => { if (focused) load(); }, [focused, load]);

  const mine = groups.find((g) => g.user_id === user.id);

  return (
    <View style={{ borderBottomColor: colors.border, borderBottomWidth: 1, paddingVertical: 10 }}>
      <FlatList
        horizontal showsHorizontalScrollIndicator={false}
        data={groups.filter((g) => g.user_id !== user.id)}
        keyExtractor={(g) => String(g.user_id)}
        contentContainerStyle={{ paddingHorizontal: 10 }}
        ListHeaderComponent={
          <TouchableOpacity
            style={styles.item}
            onPress={() => (mine ? setOpen(groups.indexOf(mine)) : nav.navigate('Upload', { mode: 'story' }))}
          >
            <View>
              <Avatar uri={user.avatar_url} name={user.username} size={58} ring={mine ? (mine.all_seen ? 'seen' : 'new') : undefined} />
              <TouchableOpacity style={styles.plus} onPress={() => nav.navigate('Upload', { mode: 'story' })}>
                <Ionicons name="add" size={14} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={styles.name}>Your story</Text>
          </TouchableOpacity>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.item} onPress={() => setOpen(groups.indexOf(item))}>
            <Avatar uri={item.avatar_url} name={item.username} size={58} ring={item.all_seen ? 'seen' : 'new'} />
            <Text style={styles.name} numberOfLines={1}>{item.username}</Text>
          </TouchableOpacity>
        )}
      />
      {open !== null ? (
        <StoryViewer groups={groups} startGroup={open} onClose={() => { setOpen(null); load(); }} />
      ) : null}
    </View>
  );
}

function StoryViewer({ groups, startGroup, onClose }) {
  const { width, height } = useWindowDimensions();
  const [g, setG] = useState(startGroup);
  const [s, setS] = useState(() => {
    const idx = groups[startGroup].stories.findIndex((x) => !x.seen);
    return idx < 0 ? 0 : idx;
  });
  const group = groups[g];
  const story = group.stories[s];
  const timer = useRef(null);

  const next = useCallback(() => {
    if (s < group.stories.length - 1) setS(s + 1);
    else if (g < groups.length - 1) { setG(g + 1); setS(0); }
    else onClose();
  }, [s, g, group, groups.length, onClose]);

  const prev = () => {
    if (s > 0) setS(s - 1);
    else if (g > 0) { setG(g - 1); setS(0); }
  };

  useEffect(() => {
    api.post(`/stories/${story.id}/view`).catch(() => {});
    timer.current = setTimeout(next, story.kind === 'video' ? VIDEO_MS : PHOTO_MS);
    return () => clearTimeout(timer.current);
  }, [story.id, story.kind, next]);

  return (
    <Modal visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: '#000' }}>
        {story.kind === 'video' ? (
          <VideoPlayer uri={story.media_url} loop={false} fit="contain" style={{ width, height }} />
        ) : (
          <Image source={{ uri: story.media_url }} style={{ width, height }} resizeMode="contain" />
        )}
        <View style={styles.bars}>
          {group.stories.map((x, i) => (
            <View key={x.id} style={[styles.bar, { backgroundColor: i <= s ? '#fff' : 'rgba(255,255,255,0.3)' }]} />
          ))}
        </View>
        <View style={[common.row, styles.head]}>
          <Avatar uri={group.avatar_url} name={group.username} size={30} />
          <Text style={[common.text, { marginLeft: 8, fontWeight: '700', flex: 1 }]}>{group.username}</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={28} color="#fff" /></TouchableOpacity>
        </View>
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <View style={{ flex: 1, flexDirection: 'row', marginTop: 90 }}>
            <Pressable style={{ flex: 1 }} onPress={prev} />
            <Pressable style={{ flex: 2 }} onPress={next} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  item: { alignItems: 'center', marginHorizontal: 6, width: 76 },
  name: { color: colors.text, fontSize: 12, marginTop: 4 },
  plus: {
    position: 'absolute', right: 0, bottom: 0, backgroundColor: colors.primary, width: 20, height: 20,
    borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg,
  },
  bars: { position: 'absolute', top: 40, left: 10, right: 10, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  head: { position: 'absolute', top: 54, left: 12, right: 12 },
});
