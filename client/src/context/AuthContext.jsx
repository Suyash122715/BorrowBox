import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { clearToken, getToken, saveToken } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true while restoring a saved session

  const logout = useCallback(() => { clearToken(); setUser(null); }, []);

  // Restore the session on first load by asking the server who the token belongs to.
  useEffect(() => {
    if (!getToken()) return;
    api.get('/auth/me').then((r) => setUser(r.data.data.user)).catch(logout).finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const login = async (email, password, remember) => {
    const { data } = await api.post('/auth/login', { email, password, remember });
    saveToken(data.data.token, remember);
    setUser(data.data.user);
  };

  const register = async (formData) => {
    const { data } = await api.post('/auth/register', formData);
    saveToken(data.data.token, false);
    setUser(data.data.user);
  };

  const updateProfile = async (formData) => {
    const { data } = await api.put('/users/me', formData);
    setUser(data.data.user);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin: user?.role === 'admin', login, register, logout, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
}
