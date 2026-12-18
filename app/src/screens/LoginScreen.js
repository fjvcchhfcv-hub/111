import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { colors, common } from '../theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [step, setStep] = useState('identifier'); // identifier -> code -> username (new users only)
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [username, setUsername] = useState('');
  const [devCode, setDevCode] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  const requestCode = () =>
    run(async () => {
      const r = await api.post('/auth/otp/request', { identifier });
      setDevCode(r.dev_code || null);
      setStep('code');
    });

  const verify = () =>
    run(async () => {
      const r = await api.post('/auth/otp/verify', { identifier, code, username: step === 'username' ? username : undefined });
      if (r.needs_username) return setStep('username');
      await signIn(r.token, r.user);
    });

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[common.screen, { justifyContent: 'center', padding: 24, alignItems: 'center' }]}
    >
      <View style={{ width: '100%', maxWidth: 380, gap: 12 }}>
        <Text style={{ color: colors.text, fontSize: 40, fontWeight: '800', marginBottom: 12 }}>Vibe</Text>

        {step === 'identifier' && (
          <>
            <Text style={common.muted}>Sign in or sign up with your email or phone number.</Text>
            <TextInput
              style={common.input} placeholder="Email or phone (+91...)" placeholderTextColor={colors.muted}
              autoCapitalize="none" keyboardType="email-address" value={identifier} onChangeText={setIdentifier}
            />
            <Button label="Send code" onPress={requestCode} busy={busy} disabled={!identifier.trim()} />
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={common.muted}>Enter the 6-digit code sent to {identifier}.</Text>
            {devCode ? <Text style={{ color: colors.primary }}>Dev code: {devCode}</Text> : null}
            <TextInput
              style={common.input} placeholder="123456" placeholderTextColor={colors.muted}
              keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode}
            />
            <Button label="Continue" onPress={verify} busy={busy} disabled={code.length !== 6} />
            <TouchableOpacity onPress={() => setStep('identifier')}><Text style={common.muted}>Use a different email or phone</Text></TouchableOpacity>
          </>
        )}

        {step === 'username' && (
          <>
            <Text style={common.muted}>Welcome! Pick a username.</Text>
            <TextInput
              style={common.input} placeholder="username" placeholderTextColor={colors.muted}
              autoCapitalize="none" value={username} onChangeText={setUsername}
            />
            <Button label="Create account" onPress={verify} busy={busy} disabled={username.trim().length < 3} />
          </>
        )}

        {error ? <Text style={common.error}>{error}</Text> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

function Button({ label, onPress, busy, disabled }) {
  return (
    <TouchableOpacity style={[common.button, (disabled || busy) && { opacity: 0.5 }]} onPress={onPress} disabled={disabled || busy}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={common.buttonText}>{label}</Text>}
    </TouchableOpacity>
  );
}
