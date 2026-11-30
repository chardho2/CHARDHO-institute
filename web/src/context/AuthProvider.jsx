import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearToken, getToken, TOKEN_KEY } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(() => getToken());
  const [ready, setReady] = useState(false);

  const setToken = useCallback((value) => {
    setTokenState(value);
    try {
      if (value) sessionStorage.setItem(TOKEN_KEY, value);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* private mode */
    }
  }, []);

  const clearSession = useCallback(() => {
    clearToken();
    setTokenState(null);
    setUser(null);
  }, []);

  useEffect(() => {
    const onExpired = () => {
      setTokenState(null);
      setUser(null);
    };
    window.addEventListener('chardho:session-expired', onExpired);
    return () => window.removeEventListener('chardho:session-expired', onExpired);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setReady(true);
      return undefined;
    }
    setReady(false);
    api
      .get('/api/auth/me')
      .then((payload) => {
        if (!cancelled) setUser(payload.data.user);
      })
      .catch(() => {
        if (!cancelled) clearSession();
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finishLogin = useCallback(
    (payload) => {
      setToken(payload.token);
      setUser(payload.user);
      return payload.user;
    },
    [setToken],
  );

  const login = useCallback(
    async ({ role, identifier, password, pin }) => {
      const payload = await api.post('/api/auth/login', { role, identifier, password, pin });
      return finishLogin(payload.data);
    },
    [finishLogin],
  );

  const requestOtp = useCallback(async (identifier) => {
    const payload = await api.post('/api/auth/otp/request', { identifier });
    return payload;
  }, []);

  const loginWithOtp = useCallback(
    async ({ identifier, code }) => {
      const payload = await api.post('/api/auth/otp/verify', { identifier, code });
      return finishLogin(payload.data);
    },
    [finishLogin],
  );

  const logout = useCallback(async () => {
    try {
      if (getToken()) await api.post('/api/auth/logout');
    } catch {
      /* session may already be gone */
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      isAuthenticated: Boolean(user),
      login,
      loginWithOtp,
      requestOtp,
      logout,
    }),
    [user, token, ready, login, loginWithOtp, requestOtp, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
