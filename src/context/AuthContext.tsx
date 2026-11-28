import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';
import type { Permission, StaffUser } from '../shared/types';

interface AuthStatus {
  needsBootstrap: boolean;
  bootstrapTokenRequired: boolean;
  authenticated: boolean;
  staff: StaffUser | null;
  permissions: Permission[];
}

interface AuthContextValue {
  status: AuthStatus;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  bootstrapOwner: (input: { name: string; email: string; password: string; bootstrapToken?: string }) => Promise<void>;
  logout: () => Promise<void>;
  can: (permission: Permission) => boolean;
}

const defaultStatus: AuthStatus = {
  needsBootstrap: false,
  bootstrapTokenRequired: false,
  authenticated: false,
  staff: null,
  permissions: [],
};

const AuthContext = createContext<AuthContextValue>({
  status: defaultStatus,
  loading: true,
  refreshAuth: async () => {},
  login: async () => {},
  bootstrapOwner: async () => {},
  logout: async () => {},
  can: () => false,
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(defaultStatus);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiFetch<AuthStatus>('/api/admin/auth/status');
      setStatus(res);
    } catch {
      setStatus(defaultStatus);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<{ staff: StaffUser; permissions: Permission[] }>('/api/admin/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setStatus({
      needsBootstrap: false,
      bootstrapTokenRequired: status.bootstrapTokenRequired,
      authenticated: true,
      staff: res.staff,
      permissions: res.permissions,
    });
  };

  const bootstrapOwner = async (input: { name: string; email: string; password: string; bootstrapToken?: string }) => {
    const res = await apiFetch<{ staff: StaffUser; permissions: Permission[] }>('/api/admin/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    setStatus({
      needsBootstrap: false,
      bootstrapTokenRequired: status.bootstrapTokenRequired,
      authenticated: true,
      staff: res.staff,
      permissions: res.permissions,
    });
  };

  const logout = async () => {
    await apiFetch('/api/admin/auth/logout', { method: 'POST' });
    setStatus((prev) => ({ ...prev, authenticated: false, staff: null, permissions: [] }));
  };

  const can = useCallback((permission: Permission) => status.permissions.includes(permission), [status.permissions]);

  return (
    <AuthContext.Provider value={{ status, loading, refreshAuth, login, bootstrapOwner, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
