import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { login, me, setAuthToken, clearAuthToken } from '../lib/api';
import { User } from '../types';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isAuthenticated: () => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const loadUser = useCallback(async () => {
    try {
      const t = localStorage.getItem('villa_token');
      if (t) {
        setAuthToken(t);
        const { data } = await me();
        setUser({ id: data.id, email: data.email, role: data.profile?.role, name: data.profile?.name, phone: data.profile?.phone });
      }
    } catch {
      setUser(null);
      clearAuthToken();
      localStorage.removeItem('villa_token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  const doLogin = async (email: string, password: string) => {
    const { data } = await login(email, password);
    setAuthToken(data.access_token);
    localStorage.setItem('villa_token', data.access_token);
    setUser({ id: data.user.id, email: data.user.email, role: data.profile?.role, name: data.profile?.name, phone: data.profile?.phone });
  };

  const doLogout = () => {
    setUser(null);
    clearAuthToken();
    localStorage.removeItem('villa_token');
    window.location.href = '/login';
  };

  const isAuthenticated = () => !!user;

  return (
    <AuthContext.Provider value={{ user, loading, login: doLogin, logout: doLogout, isAuthenticated }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth يجب أن يُستخدم داخل AuthProvider');
  return ctx;
};
