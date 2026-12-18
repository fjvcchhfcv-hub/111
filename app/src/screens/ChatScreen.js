import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View, Text, FlatList, TextInput, TouchableOpacity, Image, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../api';
import { useAuth } from '../auth';
import { useRealtime } from '../realtime';
import { colors, common } from '../theme';

export default function ChatScreen({ route, navigation }) {
  const { conversationId, user: other } = route.params;
  const { user } = useAuth();
  const { subscribe, send } = useRealtime();
  const [messages, setMessages] = useState([]); // ascending by id
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const lastTypingSent = useRef(0);
  const typingTimer = useRef(null);

  const markRead = useCallback(() => { api.post(`/conversations/${conversationId}/read`).catch(() => {}); }, [conversationId]);

  const merge = (prev, incoming) => {
    const map = new Map(prev.map((m) => [m.id, m]));
    incoming.forEach((m) => map.set(m.id, { ...map.get(m.id), ...m }));
    return [...map.values()].sort((a, b) => a.id - b.id);
  };

  useEffect(() => {
    api.get(`/conversations/${conversationId}/messages`).then((r) => {
      setMessages(r.items);
      setHasMore(r.has_more);
      markRead();
    }).catch(() => {});
  }, [conversationId, markRead]);

  useEffect(() => subscribe((m) => {
    if (m.conversation_id !== conversationId) return;
    if (m.type === 'message') {
      setMessages((prev) => merge(prev, [m.message]));
      if (m.message.sender_id !== user.id) { setTyping(false); markRead(); }
    } else if (m.type === 'typing') {
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 3000);
    } else if (m.type === 'read') {
      setMessages((prev) => prev.map((x) => (x.sender_id === user.id && !x.read_at ? { ...x, read_at: new Date().toISOString() } : x)));
    }
  }), [subscribe, conversationId, user.id, markRead]);

  useEffect(() => () => clearTimeout(typingTimer.current), []);

  const loadOlder = async () => {
    if (!hasMore || !messages.length) return;
    const r = await api.get(`/conversations/${conversationId}/messages?before=${messages[0].id}`);
    setMessages((prev) => merge(prev, r.items));
    setHasMore(r.has_more);
  };

  const onChange = (v) => {
    setText(v);
    const now = Date.now();
    if (v && now - lastTypingSent.current > 2000) {
      lastTypingSent.current = now;
      send({ type: 'typing', to: other.id, conversation_id: conversationId });
    }
  };

  const submit = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const { message } = await api.post(`/conversations/${conversationId}/messages`, { body });
      setMessages((prev) => merge(prev, [message]));
    } catch {
      setText(body);
    }
  };

  const lastMineId = [...messages].reverse().find((m) => m.sender_id === user.id)?.id;
  const data = [...messages].reverse(); // inverted list wants newest first

  return (
    <KeyboardAvoidingView style={common.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        inverted
        data={data}
        keyExtractor={(m) => String(m.id)}
        onEndReached={loadOlder}
        contentContainerStyle={{ padding: 12, gap: 6 }}
        ListHeaderComponent={typing ? <Text style={[common.muted, { marginLeft: 6 }]}>{other.username} is typing…</Text> : null}
        renderItem={({ item }) => {
          const mine = item.sender_id === user.id;
          return (
            <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '78%' }}>
              {item.post ? (
                <TouchableOpacity
                  onPress={() => navigation.navigate('Post', { postId: item.post.id })}
                  style={{ backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden', width: 200 }}
                >
                  <Image source={{ uri: item.post.thumb_url || item.post.media_url }} style={{ width: 200, height: 200 }} />
                  <Text style={[common.muted, { padding: 8 }]} numberOfLines={2}>@{item.post.username}: {item.post.caption}</Text>
                </TouchableOpacity>
              ) : null}
              {item.body ? (
                <View style={{ backgroundColor: mine ? colors.primary : colors.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9, marginTop: item.post ? 4 : 0 }}>
                  <Text style={{ color: '#fff', fontSize: 15 }}>{item.body}</Text>
                </View>
              ) : null}
              {mine && item.id === lastMineId && item.read_at ? (
                <Text style={[common.muted, { alignSelf: 'flex-end', fontSize: 11, marginTop: 2 }]}>Seen</Text>
              ) : null}
            </View>
          );
        }}
      />
      <View style={[common.row, { padding: 10, gap: 8, borderTopColor: colors.border, borderTopWidth: 1 }]}>
        <TextInput
          style={[common.input, { flex: 1 }]} placeholder="Message…" placeholderTextColor={colors.muted}
          value={text} onChangeText={onChange} onSubmitEditing={submit} returnKeyType="send"
        />
        <TouchableOpacity onPress={submit} disabled={!text.trim()}>
          <Ionicons name="send" size={24} color={text.trim() ? colors.primary : colors.muted} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
