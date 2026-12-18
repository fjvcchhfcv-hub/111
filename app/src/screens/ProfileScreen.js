import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';
import { compact } from '../util';
import Avatar from '../components/Avatar';

export default function ProfileScreen({ navigation, route }) {
  const { user: me, signOut } = useAuth();
  const username = route.params?.username || me.username;
  const isMe = username === me.username;
  const { width } = useWindowDimensions();
  const cell = Math.min(width, 640) / 3;

  const [profile, setProfile] = useState(null);
  const [posts, setPosts] = useState([]);
  const [saved, setSaved] = useState([]);
  const [tab, setTab] = useState('posts');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [p, list] = await Promise.all([api.get(`/users/${username}`), api.get(`/users/${username}/posts`)]);
      setProfile(p.user);
      setPosts(list.items);
      if (isMe) setSaved((await api.get('/me/saved')).items);
    } catch (e) {
      setError(e.message);
    }
  }, [username, isMe]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const toggleFollow = async () => {
    const was = profile.is_following;
    setProfile((p) => ({ ...p, is_following: !was, followers_count: p.followers_count + (was ? -1 : 1) }));
    try {
      await (was ? api.del(`/users/${profile.id}/follow`) : api.post(`/users/${profile.id}/follow`));
    } catch {
      setProfile((p) => ({ ...p, is_following: was, followers_count: p.followers_count + (was ? 1 : -1) }));
    }
  };

  const message = async () => {
    const { conversation } = await api.post('/conversations', { user_id: profile.id });
    navigation.navigate('Chat', { conversationId: conversation.id, user: conversation.user });
  };

  if (error) return <View style={common.screen}><Text style={[common.error, { margin: 20 }]}>{error}</Text></View>;
  if (!profile) return <View style={common.screen} />;

  const data = tab === 'saved' ? saved : posts;

  const header = (
    <View style={{ padding: 16, gap: 12 }}>
      <View style={common.row}>
        <Avatar uri={profile.avatar_url} name={profile.username} size={80} />
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'space-around' }}>
          <Stat n={profile.posts_count} label="Posts" />
          <Stat n={profile.followers_count} label="Followers" />
          <Stat n={profile.following_count} label="Following" />
        </View>
      </View>
      <View>
        <Text style={[common.text, { fontWeight: '700' }]}>{profile.display_name || profile.username}</Text>
        {profile.bio ? <Text style={common.text}>{profile.bio}</Text> : null}
      </View>
      <View style={[common.row, { gap: 8 }]}>
        {isMe ? (
          <>
            <TouchableOpacity style={[common.buttonGhost, { flex: 1 }]} onPress={() => navigation.navigate('EditProfile')}>
              <Text style={common.text}>Edit profile</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[common.buttonGhost, { flex: 1 }]} onPress={signOut}>
              <Text style={common.text}>Log out</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[profile.is_following ? common.buttonGhost : common.button, { flex: 1 }]} onPress={toggleFollow}
            >
              <Text style={profile.is_following ? common.text : common.buttonText}>{profile.is_following ? 'Following' : 'Follow'}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[common.buttonGhost, { flex: 1 }]} onPress={message}>
              <Text style={common.text}>Message</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
      {isMe && (
        <View style={[common.row, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
          {['posts', 'saved'].map((t) => (
            <TouchableOpacity
              key={t} onPress={() => setTab(t)}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: tab === t ? colors.text : 'transparent' }}
            >
              <Ionicons name={t === 'posts' ? 'grid-outline' : 'bookmark-outline'} size={22} color={tab === t ? colors.text : colors.muted} />
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );

  const body = (
    <FlatList
      data={data}
      numColumns={3}
      key="grid"
      keyExtractor={(p) => String(p.id)}
      ListHeaderComponent={header}
      contentContainerStyle={{ alignSelf: 'center', width: Math.min(width, 640) }}
      ListEmptyComponent={<Text style={[common.muted, { textAlign: 'center', marginTop: 30 }]}>Nothing here yet.</Text>}
      renderItem={({ item }) => (
        <TouchableOpacity onPress={() => navigation.navigate('Post', { postId: item.id })}>
          <Image source={{ uri: item.thumb_url || item.media_url }} style={{ width: cell, height: cell, borderWidth: 0.5, borderColor: colors.bg, backgroundColor: colors.card }} />
          {item.kind !== 'photo' && (
            <Ionicons name={item.kind === 'reel' ? 'film' : 'play'} size={16} color="#fff" style={{ position: 'absolute', top: 6, right: 6 }} />
          )}
        </TouchableOpacity>
      )}
    />
  );

  return isMe && !route.params?.username ? <SafeAreaView style={common.screen} edges={['top']}>{body}</SafeAreaView> : <View style={common.screen}>{body}</View>;
}

function Stat({ n, label }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{compact(n)}</Text>
      <Text style={common.muted}>{label}</Text>
    </View>
  );
}
