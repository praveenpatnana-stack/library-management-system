import { api } from './api';
import type { BorrowTransaction, FineRecord, Member, PaginationMeta } from '../types';

export interface MemberPayload {
  fullName: string;
  profileImage?: string;
  email: string;
  phone: string;
  address: string;
  memberType: 'Student' | 'Faculty' | 'Staff' | 'General Member';
  registrationDate: string;
  membershipExpiry: string;
  membershipStatus: 'Active' | 'Inactive' | 'Suspended';
}

export interface MemberProfileData {
  member: Member;
  currentlyBorrowed: BorrowTransaction[];
  overdueBooks: BorrowTransaction[];
  returnedHistory: BorrowTransaction[];
  allTransactions: BorrowTransaction[];
  fines: FineRecord[];
  outstandingFineTotal: number;
}

export const memberService = {
  async list(params: {
    search?: string;
    status?: string;
    memberType?: string;
    page?: number;
    limit?: number;
  }) {
    const res = await api.get<{
      success: boolean;
      data: Member[];
      pagination: PaginationMeta;
    }>('/members', { params });
    return res.data;
  },

  async getById(id: number | string) {
    const res = await api.get<{ success: boolean; data: MemberProfileData }>(`/members/${id}`);
    return res.data.data;
  },

  async create(payload: MemberPayload) {
    const res = await api.post<{ success: boolean; data: Member }>('/members', payload);
    return res.data.data;
  },

  async update(id: number | string, payload: MemberPayload) {
    const res = await api.put<{ success: boolean; data: Member }>(`/members/${id}`, payload);
    return res.data.data;
  },

  async remove(id: number) {
    await api.delete(`/members/${id}`);
  },
};
