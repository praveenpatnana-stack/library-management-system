import { api } from './api';
import type { BorrowTransaction, FineRecord, PaginationMeta } from '../types';

export const borrowingService = {
  async list(params: {
    search?: string;
    status?: string;
    category?: string;
    memberId?: number;
    fromDate?: string;
    toDate?: string;
    page?: number;
    limit?: number;
  }) {
    const res = await api.get<{
      success: boolean;
      data: BorrowTransaction[];
      pagination: PaginationMeta;
    }>('/transactions', { params });
    return res.data;
  },

  async getById(id: number) {
    const res = await api.get<{
      success: boolean;
      data: BorrowTransaction & { fines: FineRecord[] };
    }>(`/transactions/${id}`);
    return res.data.data;
  },

  async issue(payload: {
    memberId: number;
    bookId: number;
    issueDate: string;
    dueDate: string;
    notes?: string;
  }) {
    const res = await api.post('/transactions/issue', payload);
    return res.data.data;
  },

  async returnBook(payload: { transactionId: number; returnDate: string; notes?: string }) {
    const res = await api.post<{
      success: boolean;
      data: {
        id: number;
        transaction_id: string;
        book_title: string;
        member_name: string;
        overdueDays: number;
        onTime: boolean;
        generatedFine: number;
      };
    }>('/transactions/return', payload);
    return res.data.data;
  },

  async listFines(params: { status?: string; search?: string }) {
    const res = await api.get<{
      success: boolean;
      data: FineRecord[];
      summary: {
        total_fines: number;
        total_collected: number;
        total_outstanding: number;
        total_waived: number;
      };
    }>('/fines', { params });
    return res.data;
  },

  async updateFine(
    id: number,
    payload: { action: 'pay' | 'waive'; amount?: number; remarks: string }
  ) {
    const res = await api.put(`/fines/${id}`, payload);
    return res.data.data;
  },
};
