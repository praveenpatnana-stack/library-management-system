import { api } from './api';
import type { AdminAccount, AdminRole, AuthUser, SystemStatus } from '../types';

export const authService = {
  async getStatus(): Promise<SystemStatus> {
    const res = await api.get<{ success: boolean; data: SystemStatus }>('/health');
    return res.data.data;
  },

  async setupInitialAdmin(payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
  }): Promise<{ token: string; user: AuthUser }> {
    const res = await api.post<{ success: boolean; data: { token: string; user: AuthUser } }>(
      '/auth/setup',
      payload
    );
    return res.data.data;
  },

  async login(identifier: string, password: string): Promise<{ token: string; user: AuthUser }> {
    const res = await api.post<{ success: boolean; data: { token: string; user: AuthUser } }>(
      '/auth/login',
      { identifier, password }
    );
    return res.data.data;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async me(): Promise<AuthUser> {
    const res = await api.get<{ success: boolean; data: AuthUser }>('/auth/me');
    return res.data.data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await api.post('/auth/change-password', { currentPassword, newPassword });
  },

  async listAdmins(): Promise<AdminAccount[]> {
    const res = await api.get<{ success: boolean; data: AdminAccount[] }>('/admins');
    return res.data.data;
  },

  async createAdmin(payload: {
    username: string;
    email: string;
    fullName: string;
    password: string;
    role: AdminRole;
  }): Promise<AdminAccount> {
    const res = await api.post<{ success: boolean; data: AdminAccount }>('/admins', payload);
    return res.data.data;
  },

  async updateAdmin(
    id: number,
    payload: { fullName?: string; role?: AdminRole; status?: 'Active' | 'Inactive' }
  ): Promise<void> {
    await api.put(`/admins/${id}`, payload);
  },
};
