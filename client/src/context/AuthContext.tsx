'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { StudentUser } from '@/types';
import { apiRequest, getStudentToken, setStudentToken } from '@/lib/api';

interface AuthContextValue {
  user: StudentUser | null;
  loading: boolean;
  setSession: (token: string, user: StudentUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<StudentUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getStudentToken();
    if (!token) {
      setLoading(false);
      return;
    }

    apiRequest<{ user: StudentUser }>('/auth/me')
      .then((res) => {
        if (res.user.role === 'student') {
          setUser(res.user);
        } else {
          setStudentToken(null);
        }
      })
      .catch(() => {
        setStudentToken(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const setSession = (token: string, nextUser: StudentUser) => {
    setStudentToken(token);
    setUser(nextUser);
  };

  const logout = () => {
    setStudentToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
