import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService';
import { setAuthToken, setUnauthorizedHandler } from '../services/api';
import type { AuthUser, SystemStatus } from '../types';

interface AuthContextValue {
  user: AuthUser | null;
  systemStatus: SystemStatus | null;
  loadingStatus: boolean;
  refreshStatus: () => Promise<SystemStatus>;
  login: (identifier: string, password: string) => Promise<void>;
  setupInitialAdmin: (payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const handleForceLogout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(handleForceLogout);
  }, [handleForceLogout]);

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const status = await authService.getStatus();
      setSystemStatus(status);
      return status;
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    refreshStatus().catch(() => {
      setLoadingStatus(false);
    });
  }, [refreshStatus]);

  const login = useCallback(async (identifier: string, password: string) => {
    const res = await authService.login(identifier, password);
    setAuthToken(res.token);
    setUser(res.user);
  }, []);

  const setupInitialAdmin = useCallback(
    async (payload: {
      username: string;
      email: string;
      fullName: string;
      password: string;
    }) => {
      const res = await authService.setupInitialAdmin(payload);
      setAuthToken(res.token);
      setUser(res.user);
      await refreshStatus();
    },
    [refreshStatus]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // ignore logout error if token expired
    } finally {
      setAuthToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        systemStatus,
        loadingStatus,
        refreshStatus,
        login,
        setupInitialAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
