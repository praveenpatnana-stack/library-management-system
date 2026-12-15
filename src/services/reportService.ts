import { api } from './api';
import type {
  DashboardCharts,
  DashboardStats,
  LibrarySettings,
  NotificationItem,
} from '../types';

export const reportService = {
  async getDashboardStats(): Promise<DashboardStats> {
    const res = await api.get<{ success: boolean; data: DashboardStats }>('/dashboard/stats');
    return res.data.data;
  },

  async getDashboardCharts(): Promise<DashboardCharts> {
    const res = await api.get<{ success: boolean; data: DashboardCharts }>('/dashboard/charts');
    return res.data.data;
  },

  async getRecentActivities() {
    const res = await api.get('/dashboard/recent-activities');
    return res.data.data;
  },

  async getBooksReport(params: { availability?: string; category?: string; search?: string }) {
    const res = await api.get('/reports/books', { params });
    return res.data.data;
  },

  async getBorrowedReport(params: { fromDate?: string; toDate?: string; status?: string }) {
    const res = await api.get('/reports/borrowed', { params });
    return res.data.data;
  },

  async getOverdueReport(params: { search?: string }) {
    const res = await api.get('/reports/overdue', { params });
    return res.data.data;
  },

  async getMembersReport(params: { fromDate?: string; toDate?: string }) {
    const res = await api.get('/reports/members', { params });
    return res.data.data;
  },

  async getFinesReport(params: { status?: string; fromDate?: string; toDate?: string }) {
    const res = await api.get('/reports/fines', { params });
    return res.data.data;
  },

  async getSettings(): Promise<LibrarySettings> {
    const res = await api.get<{ success: boolean; data: LibrarySettings }>('/settings');
    return res.data.data;
  },

  async updateSettings(payload: Partial<LibrarySettings>): Promise<LibrarySettings> {
    const res = await api.put<{ success: boolean; data: LibrarySettings }>('/settings', payload);
    return res.data.data;
  },

  async initializeSampleCatalog(): Promise<void> {
    await api.post('/settings/sample-data');
  },

  async listNotifications(unreadOnly = false) {
    const res = await api.get<{
      success: boolean;
      data: NotificationItem[];
      unreadCount: number;
    }>('/notifications', { params: { unreadOnly } });
    return res.data;
  },

  async markNotificationRead(id: number) {
    await api.put(`/notifications/${id}/read`);
  },

  async markAllNotificationsRead() {
    await api.put('/notifications/read-all');
  },

  async globalSearch(q: string) {
    const res = await api.get('/search', { params: { q } });
    return res.data.data;
  },
};
