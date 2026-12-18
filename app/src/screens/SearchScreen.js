import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, FlatList, TouchableOpacity } from 'react-native';
import { api } from '../api';
import { colors, common } from '../theme';
import Avatar from '../components/Avatar';

// mode "profile": open the user's profile. mode "chat": start a conversation.
export default function SearchScreen({ navigation, route }) {
  const mode = route.params?.mode || 'profile';
  const [q, setQ] = useState('');
  const [items, setItems] = useState([]);

  useEffect(() => {
    if (!q.trim()) { setItems([]); return undefined; }
    const t = setTimeout(async () => {
      try { setItems((await api.get(`/users/search?q=${encodeURIComponent(q.trim())}`)).items); } catch { /* ignore */ }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const open = async (u) => {
    if (mode === 'chat') {
      try {
        const { conversation } = await api.post('/conversations', { user_id: u.id });
        navigation.replace('Chat', { conversationId: conversation.id, user: conversation.user });
      } catch { /* ignore (e.g. messaging yourself) */ }
    } else {
      navigation.navigate('UserProfile', { username: u.username });
    }
  };

  return (
    <View style={[common.screen, { padding: 12 }]}>
      <TextInput
        style={common.input} placeholder="Search people" placeholderTextColor={colors.muted}
        autoCapitalize="none" autoFocus value={q} onChangeText={setQ}
      />
      <FlatList
        data={items}
        keyExtractor={(u) => String(u.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => open(item)} style={[common.row, { paddingVertical: 10 }]}>
            <Avatar uri={item.avatar_url} name={item.username} size={42} />
            <View style={{ marginLeft: 12 }}>
              <Text style={[common.text, { fontWeight: '700' }]}>{item.username}</Text>
              {item.display_name ? <Text style={common.muted}>{item.display_name}</Text> : null}
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}
