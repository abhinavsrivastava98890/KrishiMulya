import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredToken, setStoredToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('demo');
  const [demoAccounts, setDemoAccounts] = useState([]);
  const [blockedMessage, setBlockedMessage] = useState('');
  const [traderProfile, setTraderProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadMode = useCallback(async () => {
    try {
      const data = await apiRequest('/api/auth/mode', { token: '' });
      setMode(data.mode || 'demo');
      setDemoAccounts(data.demoAccounts || []);
    } catch {
      // Backend might still be starting up
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const data = await apiRequest('/api/me');
      setUser(data.user);
      setTraderProfile(data.traderProfile || null);
      setBlockedMessage('');
      if (data.mode) setMode(data.mode);
      return data.user;
    } catch (err) {
      setStoredToken(null);
      setUser(null);
      if (err?.status === 403) {
        setBlockedMessage(err.message || 'Account suspended. Contact support.');
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMode();
    refreshProfile();
  }, [loadMode, refreshProfile]);

  const login = async ({ email, password }) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: { email, password },
      token: '',
    });
    setStoredToken(data.token);
    setUser(data.user);
    setTraderProfile(null);
    await refreshProfile();
    setBlockedMessage('');
    if (data.mode) setMode(data.mode);
    return data.user;
  };

  const signup = async (payload) => {
    const data = await apiRequest('/api/auth/signup', {
      method: 'POST',
      body: payload,
      token: '',
    });
    if (data.token) setStoredToken(data.token);
    if (data.user) {
      setUser(data.user);
      setTraderProfile(null);
      setBlockedMessage('');
      await refreshProfile();
    }
    if (data.mode) setMode(data.mode);
    return data.user;
  };

  const sendOtp = async ({ phone }) => {
    const data = await apiRequest('/api/auth/otp/send', {
      method: 'POST',
      body: { phone },
      token: '',
    });
    if (data.mode) setMode(data.mode);
    return data;
  };

  const verifyOtp = async ({ phone, otp }) => {
    const data = await apiRequest('/api/auth/otp/verify', {
      method: 'POST',
      body: { phone, otp },
      token: '',
    });
    setStoredToken(data.token);
    setUser(data.user);
    setTraderProfile(null);
    await refreshProfile();
    setBlockedMessage('');
    if (data.mode) setMode(data.mode);
    return data.user;
  };

  const logout = () => {
    setStoredToken(null);
    setUser(null);
    setTraderProfile(null);
  };

  const updateProfile = async (patch) => {
    const data = await apiRequest('/api/me', { method: 'PATCH', body: patch });
    setUser(data.user);
    await refreshProfile();
    return data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        traderProfile,
        mode,
        demoAccounts,
        blockedMessage,
        clearBlockedMessage: () => setBlockedMessage(''),
        loading,
        login,
        signup,
        sendOtp,
        verifyOtp,
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
