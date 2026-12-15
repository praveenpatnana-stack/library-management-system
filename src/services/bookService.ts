import { api } from './api';
import type { Book, BorrowTransaction, PaginationMeta } from '../types';

export interface BookPayload {
  title: string;
  author: string;
  isbn: string;
  publisher: string;
  edition: string;
  category: string;
  publicationYear: number;
  language: string;
  totalCopies: number;
  availableCopies?: number;
  shelfNumber: string;
  coverImage?: string;
  description: string;
}

export const bookService = {
  async list(params: {
    search?: string;
    category?: string;
    availability?: string;
    year?: string;
    language?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) {
    const res = await api.get<{
      success: boolean;
      data: Book[];
      pagination: PaginationMeta;
      facets: { categories: string[]; languages: string[]; years: number[] };
    }>('/books', { params });
    return res.data;
  },

  async getById(id: number | string) {
    const res = await api.get<{
      success: boolean;
      data: Book & { history: BorrowTransaction[] };
    }>(`/books/${id}`);
    return res.data.data;
  },

  async create(payload: BookPayload) {
    const res = await api.post<{ success: boolean; data: Book }>('/books', payload);
    return res.data.data;
  },

  async update(id: number | string, payload: BookPayload) {
    const res = await api.put<{ success: boolean; data: Book }>(`/books/${id}`, payload);
    return res.data.data;
  },

  async remove(id: number) {
    await api.delete(`/books/${id}`);
  },

  async uploadImage(dataUrl: string): Promise<string> {
    const res = await api.post<{ success: boolean; data: { url: string } }>('/upload', {
      dataUrl,
    });
    return res.data.data.url;
  },
};
