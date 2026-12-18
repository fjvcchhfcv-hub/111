import React from 'react';
import { Image, View, Text } from 'react-native';
import { colors } from '../theme';

export default function Avatar({ uri, name = '?', size = 36, ring }) {
  const inner = uri ? (
    <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.card }} />
  ) : (
    <View
      style={{
        width: size, height: size, borderRadius: size / 2, backgroundColor: colors.border,
        alignItems: 'center', justifyContent: 'center',
      }}
    >
      <Text style={{ color: colors.text, fontWeight: '700', fontSize: size * 0.42 }}>
        {name.slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
  if (!ring) return inner;
  return (
    <View
      style={{
        padding: 2, borderRadius: (size + 8) / 2, borderWidth: 2,
        borderColor: ring === 'seen' ? colors.border : colors.primary,
      }}
    >
      {inner}
    </View>
  );
}
