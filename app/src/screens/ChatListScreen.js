import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { useAuth } from '../auth';
import { useRealtime } from '../realtime';
import { colors, common } from '../theme';
import { timeAgo } from '../util';
import Avatar from '../components/Avatar';

export default function ChatListScreen({ navigation }) {
  const { user } = useAuth();
  const { subscribe } = useRealtime();
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    try { setItems((await api.get('/conversations')).items); } catch { /* ignore */ }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => subscribe((m) => { if (m.type === 'message' || m.type === 'read') load(); }), [subscribe, load]);

  return (
    <SafeAreaView style={common.screen} edges={['top']}>
      <View style={[common.row, { paddingHorizontal: 14, paddingVertical: 8 }]}>
        <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', flex: 1 }}>Messages</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Search', { mode: 'chat' })}>
          <Ionicons name="create-outline" size={26} color={colors.text} />
        </TouchableOpacity>
      </View>
      <FlatList
        data={items}
        keyExtractor={(c) => String(c.id)}
        ListEmptyComponent={<Text style={[common.muted, { textAlign: 'center', marginTop: 60 }]}>No conversations yet.</Text>}
        renderItem={({ item }) => {
          const preview = item.last_body || (item.last_post_id ? 'Shared a post' : '');
          const mine = item.last_sender_id === user.id;
          return (
            <TouchableOpacity
              style={[common.row, { paddingHorizontal: 14, paddingVertical: 10 }]}
              onPress={() => navigation.navigate('Chat', { conversationId: item.id, user: { id: item.user_id, username: item.username, avatar_url: item.avatar_url } })}
            >
              <Avatar uri={item.avatar_url} name={item.username} size={48} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[common.text, { fontWeight: item.unread ? '800' : '600' }]}>{item.username}</Text>
                <Text style={[common.muted, item.unread ? { color: colors.text } : null]} numberOfLines={1}>
                  {mine ? 'You: ' : ''}{preview} · {timeAgo(item.last_at)}
                </Text>
              </View>
              {item.unread > 0 && (
                <View style={{ backgroundColor: colors.primary, minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{item.unread}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}
