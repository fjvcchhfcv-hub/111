import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';
import { timeAgo } from '../util';
import Avatar from '../components/Avatar';

export default function CommentsScreen({ route }) {
  const { postId } = route.params;
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.get(`/posts/${postId}/comments`).then((r) => setItems(r.items)).catch((e) => setError(e.message));
  }, [postId]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setText('');
    try {
      const { comment } = await api.post(`/posts/${postId}/comments`, { body });
      setItems((prev) => [...prev, comment]);
    } catch (e) {
      setError(e.message);
      setText(body);
    }
  };

  const remove = async (c) => {
    if (c.user_id !== user.id) return;
    try {
      await api.del(`/comments/${c.id}`);
      setItems((prev) => prev.filter((x) => x.id !== c.id));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <KeyboardAvoidingView style={common.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
      <FlatList
        data={items}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ padding: 14, gap: 14 }}
        ListEmptyComponent={<Text style={[common.muted, { textAlign: 'center', marginTop: 40 }]}>No comments yet.</Text>}
        renderItem={({ item }) => (
          <TouchableOpacity activeOpacity={0.8} onLongPress={() => remove(item)} style={common.row}>
            <Avatar uri={item.avatar_url} name={item.username} size={32} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={common.text}>
                <Text style={{ fontWeight: '700' }}>{item.username} </Text>
                {item.body}
              </Text>
              <Text style={common.muted}>{timeAgo(item.created_at)}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
      {error ? <Text style={[common.error, { paddingHorizontal: 14 }]}>{error}</Text> : null}
      <View style={[common.row, { padding: 10, gap: 8, borderTopColor: colors.border, borderTopWidth: 1 }]}>
        <TextInput
          style={[common.input, { flex: 1 }]} placeholder="Add a comment..." placeholderTextColor={colors.muted}
          value={text} onChangeText={setText} onSubmitEditing={send} returnKeyType="send"
        />
        <TouchableOpacity onPress={send} disabled={!text.trim()}>
          <Text style={{ color: colors.primary, fontWeight: '700', opacity: text.trim() ? 1 : 0.4 }}>Post</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}
