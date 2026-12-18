import { StyleSheet } from 'react-native';

export const colors = {
  bg: '#000000',
  card: '#121212',
  border: '#262626',
  text: '#f5f5f5',
  muted: '#9a9a9a',
  primary: '#7c5cff',
  danger: '#ff4d6d',
  like: '#ff3b5c',
};

export const common = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  text: { color: colors.text, fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center' },
  input: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  buttonGhost: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  error: { color: colors.danger, fontSize: 13 },
});
