-- LibVault Default Settings & Reference Seed Data
-- Note: Administrator accounts are NOT seeded with hardcoded passwords.
-- Create the initial Super Admin securely through the first-run setup screen (/login).

USE libvault;

INSERT IGNORE INTO settings (setting_key, setting_value) VALUES
  ('library_name', 'LibVault Central Library — Nalanda Bhavan'),
  ('library_address', '14 Vidya Marg, Indraprastha Enclave, New Delhi 110001'),
  ('library_email', 'circulation@libvault.in'),
  ('library_phone', '+91 11 2348 9100'),
  ('max_borrow_limit', '5'),
  ('default_borrow_days', '14'),
  ('fine_per_day', '10.00'),
  ('membership_duration_days', '365'),
  ('default_categories', 'Indian Literature,History & Heritage,Philosophy,Computer Science,Mathematics,Physics,Economics,Architecture,Medicine,Arts & Culture'),
  ('default_theme', 'light');
