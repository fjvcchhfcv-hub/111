import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, ActivityIndicator, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { api } from '../api';
import { colors, common } from '../theme';
import VideoPlayer from '../components/VideoPlayer';

const MODES = [
  { key: 'post', label: 'Post', hint: 'Photo or video' },
  { key: 'reel', label: 'Reel', hint: 'Short vertical video' },
  { key: 'story', label: 'Story', hint: 'Disappears in 24h' },
];

export default function UploadScreen({ navigation, route }) {
  const { remixOf, remixUser } = route.params || {};
  const [mode, setMode] = useState(route.params?.mode || (remixOf ? 'reel' : 'post'));
  const [asset, setAsset] = useState(null);
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const videoOnly = mode === 'reel' || !!remixOf;

  const pick = async (camera) => {
    setError('');
    const opts = {
      mediaTypes: videoOnly ? ['videos'] : ['images', 'videos'],
      quality: 0.9,
      videoMaxDuration: mode === 'reel' ? 90 : undefined,
    };
    if (camera) {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return setError('Camera permission denied');
    }
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (!res.canceled) setAsset(res.assets[0]);
  };

  const submit = async () => {
    if (!asset) return;
    setBusy(true);
    setError('');
    try {
      const file = { uri: asset.uri, fileName: asset.fileName, mimeType: asset.mimeType, type: asset.type };
      if (mode === 'story') {
        await api.upload('/stories', {}, file);
      } else {
        const isVideo = asset.type === 'video';
        const kind = mode === 'reel' || remixOf ? 'reel' : isVideo ? 'video' : 'photo';
        await api.upload('/posts', { kind, caption, remix_of: remixOf }, file);
      }
      navigation.goBack();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView style={common.screen} contentContainerStyle={{ padding: 16, gap: 14 }}>
      {remixUser ? <Text style={common.muted}>Remixing @{remixUser}'s video</Text> : null}

      {!remixOf && (
        <View style={[common.row, { gap: 8 }]}>
          {MODES.map((m) => (
            <TouchableOpacity
              key={m.key} onPress={() => { setMode(m.key); setAsset(null); }}
              style={{ flex: 1, padding: 10, borderRadius: 10, alignItems: 'center', backgroundColor: mode === m.key ? colors.primary : colors.card }}
            >
              <Text style={{ color: '#fff', fontWeight: '700' }}>{m.label}</Text>
              <Text style={{ color: '#ddd', fontSize: 11 }}>{m.hint}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {asset ? (
        asset.type === 'video' ? (
          <VideoPlayer uri={asset.uri} controls fit="contain" style={{ width: '100%', height: 320, backgroundColor: '#000' }} />
        ) : (
          <Image source={{ uri: asset.uri }} style={{ width: '100%', height: 320, backgroundColor: colors.card }} resizeMode="contain" />
        )
      ) : (
        <View style={{ height: 200, borderRadius: 12, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
          <Text style={common.muted}>{videoOnly ? 'Choose a video' : 'Choose a photo or video'}</Text>
        </View>
      )}

      <View style={[common.row, { gap: 10 }]}>
        <TouchableOpacity style={[common.buttonGhost, { flex: 1 }]} onPress={() => pick(false)}>
          <Text style={common.text}>Library</Text>
        </TouchableOpacity>
        {Platform.OS !== 'web' && (
          <TouchableOpacity style={[common.buttonGhost, { flex: 1 }]} onPress={() => pick(true)}>
            <Text style={common.text}>Camera</Text>
          </TouchableOpacity>
        )}
      </View>

      {mode !== 'story' && (
        <TextInput
          style={[common.input, { minHeight: 80, textAlignVertical: 'top' }]} multiline
          placeholder="Write a caption..." placeholderTextColor={colors.muted}
          value={caption} onChangeText={setCaption}
        />
      )}

      {error ? <Text style={common.error}>{error}</Text> : null}

      <TouchableOpacity style={[common.button, (!asset || busy) && { opacity: 0.5 }]} disabled={!asset || busy} onPress={submit}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>Share</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}
