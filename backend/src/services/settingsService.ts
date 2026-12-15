import type { RowDataPacket } from 'mysql2/promise';
import { queryRows, executeSql } from '../config/database.ts';

export interface LibrarySettings {
  library_name: string;
  library_address: string;
  library_email: string;
  library_phone: string;
  max_borrow_limit: number;
  default_borrow_days: number;
  fine_per_day: number;
  membership_duration_days: number;
  default_categories: string;
  default_theme: 'light' | 'dark';
}

const FALLBACK_SETTINGS: LibrarySettings = {
  library_name: 'LibVault Central Library — Nalanda Bhavan',
  library_address: '14 Vidya Marg, Indraprastha Enclave, New Delhi 110001',
  library_email: 'circulation@libvault.in',
  library_phone: '+91 11 2348 9100',
  max_borrow_limit: 5,
  default_borrow_days: 14,
  fine_per_day: 10,
  membership_duration_days: 365,
  default_categories:
    'Indian Literature,History & Heritage,Philosophy,Computer Science,Mathematics,Physics,Economics,Architecture,Medicine,Arts & Culture',
  default_theme: 'light',
};

export async function getAllSettings(): Promise<LibrarySettings> {
  const rows = await queryRows<RowDataPacket[]>('SELECT setting_key, setting_value FROM settings');
  const map: Record<string, string> = {};
  for (const r of rows) {
    map[String(r.setting_key)] = String(r.setting_value);
  }

  return {
    library_name: map.library_name || FALLBACK_SETTINGS.library_name,
    library_address: map.library_address ?? FALLBACK_SETTINGS.library_address,
    library_email: map.library_email || FALLBACK_SETTINGS.library_email,
    library_phone: map.library_phone ?? FALLBACK_SETTINGS.library_phone,
    max_borrow_limit: Number(map.max_borrow_limit || FALLBACK_SETTINGS.max_borrow_limit),
    default_borrow_days: Number(map.default_borrow_days || FALLBACK_SETTINGS.default_borrow_days),
    fine_per_day: Number(map.fine_per_day ?? FALLBACK_SETTINGS.fine_per_day),
    membership_duration_days: Number(
      map.membership_duration_days || FALLBACK_SETTINGS.membership_duration_days
    ),
    default_categories: map.default_categories || FALLBACK_SETTINGS.default_categories,
    default_theme: 'light',
  };
}

export async function updateSettingsMap(updates: Record<string, string | number>): Promise<LibrarySettings> {
  for (const [key, val] of Object.entries(updates)) {
    if (val === undefined) continue;
    await executeSql(
      `INSERT INTO settings (setting_key, setting_value)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)`,
      [key, String(val)]
    );
  }
  return getAllSettings();
}
