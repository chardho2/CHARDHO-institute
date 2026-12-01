import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, clearToken, getToken, setToken as saveToken, CLIENT_BUILD } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setTokenState] = useState(() => getToken());
  const [ready, setReady] = useState(false);

  const setToken = useCallback((value) => {
    setTokenState(value);
    saveToken(value);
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
      // Diagnostic breadcrumb: confirms that the browser really received a
      // token and that the API client can read it back after sign-in.
      try {
        const params = new URLSearchParams({
          login: '1',
          token: payload.token ? '1' : '0',
          memory: getToken() ? '1' : '0',
          build: CLIENT_BUILD,
        });
        fetch(`/api/health?${params}`, { cache: 'no-store' }).catch(() => {});
      } catch {
        /* diagnostics must never block sign-in */
      }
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

  const loginWithGoogle = useCallback(
    async (credential) => {
      const payload = await api.post('/api/auth/google', { credential });
      return finishLogin(payload.data);
    },
    [finishLogin],
  );

  const requestOtp = useCallback(async (input) => {
    const body = typeof input === 'string' ? { identifier: input } : input;
    const payload = await api.post('/api/auth/otp/request', body);
    return payload;
  }, []);

  const loginWithOtp = useCallback(
    async ({ identifier, code, role = 'student', pin }) => {
      const payload = await api.post('/api/auth/otp/verify', { identifier, code, role, pin });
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
      loginWithGoogle,
      loginWithOtp,
      requestOtp,
      logout,
    }),
    [user, token, ready, login, loginWithGoogle, loginWithOtp, requestOtp, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
