import React, { useEffect, useState } from 'react';
import { Modal, View, Text, TextInput, FlatList, TouchableOpacity, Share, StyleSheet } from 'react-native';
import { api } from '../api';
import { colors, common } from '../theme';
import Avatar from './Avatar';

// Send a post to a user as a DM, or share it through the system share sheet.
export default function ShareModal({ post, visible, onClose, onShared }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [sent, setSent] = useState({});

  useEffect(() => {
    if (!visible) { setQ(''); setResults([]); setSent({}); }
  }, [visible]);

  useEffect(() => {
    if (!q.trim()) { setResults([]); return undefined; }
    const t = setTimeout(async () => {
      try { setResults((await api.get(`/users/search?q=${encodeURIComponent(q)}`)).items); } catch { /* ignore */ }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const sendTo = async (u) => {
    setSent((s) => ({ ...s, [u.id]: true }));
    try {
      await api.post(`/posts/${post.id}/share`, { to_user_id: u.id });
      onShared?.();
    } catch {
      setSent((s) => ({ ...s, [u.id]: false }));
    }
  };

  const shareOut = async () => {
    try {
      const r = await Share.share({ message: `Check out @${post.username} on Vibe: ${post.caption || ''}`.trim() });
      if (r.action !== Share.dismissedAction) {
        await api.post(`/posts/${post.id}/share`);
        onShared?.();
      }
    } catch { /* cancelled */ }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={styles.sheet}>
        <Text style={[common.text, { fontWeight: '700', marginBottom: 10 }]}>Share</Text>
        <TextInput
          style={common.input} placeholder="Search people" placeholderTextColor={colors.muted}
          value={q} onChangeText={setQ} autoCapitalize="none"
        />
        <FlatList
          data={results}
          keyExtractor={(u) => String(u.id)}
          style={{ maxHeight: 260, marginTop: 8 }}
          renderItem={({ item }) => (
            <View style={[common.row, { paddingVertical: 8 }]}>
              <Avatar uri={item.avatar_url} name={item.username} />
              <Text style={[common.text, { flex: 1, marginLeft: 10 }]}>{item.username}</Text>
              <TouchableOpacity onPress={() => sendTo(item)} disabled={sent[item.id]} style={common.buttonGhost}>
                <Text style={common.text}>{sent[item.id] ? 'Sent' : 'Send'}</Text>
              </TouchableOpacity>
            </View>
          )}
        />
        <TouchableOpacity onPress={shareOut} style={[common.button, { marginTop: 12 }]}>
          <Text style={common.buttonText}>Share to other apps</Text>
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: colors.card, padding: 16, paddingBottom: 28, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
});
