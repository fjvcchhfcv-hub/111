import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, setToken, tokenStore, setUnauthorizedHandler } from './api';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(null);
  const [loading, setLoading] = useState(true);

  const clear = useCallback(async () => {
    setToken(null);
    setTokenState(null);
    setUser(null);
    await tokenStore.clear();
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(clear);
    (async () => {
      try {
        const saved = await tokenStore.get();
        if (saved) {
          setToken(saved);
          const { user: me } = await api.get('/me');
          setTokenState(saved);
          setUser(me);
        }
      } catch {
        await clear();
      } finally {
        setLoading(false);
      }
    })();
  }, [clear]);

  const signIn = useCallback(async (newToken, newUser) => {
    setToken(newToken);
    await tokenStore.set(newToken);
    setTokenState(newToken);
    setUser(newUser);
  }, []);

  const signOut = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* token may already be invalid */ }
    await clear();
  }, [clear]);

  return (
    <AuthContext.Provider value={{ user, token, loading, signIn, signOut, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}
