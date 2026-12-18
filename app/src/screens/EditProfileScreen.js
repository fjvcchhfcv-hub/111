import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';
import Avatar from '../components/Avatar';

export default function EditProfileScreen({ navigation }) {
  const { user, setUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.display_name);
  const [bio, setBio] = useState(user.bio);
  const [avatar, setAvatar] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const pickAvatar = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (!res.canceled) setAvatar(res.assets[0]);
  };

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      let next = (await api.patch('/me', { display_name: displayName, bio })).user;
      if (avatar) {
        next = (await api.upload('/me/avatar', {}, { uri: avatar.uri, fileName: avatar.fileName, mimeType: avatar.mimeType, type: avatar.type })).user;
      }
      setUser(next);
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[common.screen, { padding: 16, gap: 14 }]}>
      <TouchableOpacity onPress={pickAvatar} style={{ alignItems: 'center', gap: 8 }}>
        <Avatar uri={avatar?.uri || user.avatar_url} name={user.username} size={96} />
        <Text style={{ color: colors.primary }}>Change photo</Text>
      </TouchableOpacity>
      <TextInput style={common.input} placeholder="Name" placeholderTextColor={colors.muted} value={displayName} onChangeText={setDisplayName} />
      <TextInput
        style={[common.input, { minHeight: 90, textAlignVertical: 'top' }]} multiline maxLength={300}
        placeholder="Bio" placeholderTextColor={colors.muted} value={bio} onChangeText={setBio}
      />
      {error ? <Text style={common.error}>{error}</Text> : null}
      <TouchableOpacity style={[common.button, busy && { opacity: 0.5 }]} disabled={busy} onPress={save}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Save</Text>}
      </TouchableOpacity>
    </View>
  );
}
